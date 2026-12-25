import json

import httpx
import pytest

from app.storage import StorageError
from app.storage.supabase import SupabaseStorage

BASE_URL = "https://project.supabase.co/"
OBJECT_URL = "https://project.supabase.co/storage/v1/object/resumes"
SIGN_URL = "https://project.supabase.co/storage/v1/object/sign/resumes"
LEGACY_KEY = "eyJhbGciOiJIUzI1NiJ9.service-role"
SECRET_KEY = "sb_secret_abc123"


def make_storage(
    handler, key: str = LEGACY_KEY
) -> tuple[SupabaseStorage, list[httpx.Request]]:
    requests: list[httpx.Request] = []

    def record(request: httpx.Request) -> httpx.Response:
        requests.append(request)
        return handler(request)

    storage = SupabaseStorage(
        base_url=BASE_URL,
        service_key=key,
        bucket="resumes",
        timeout=5,
        transport=httpx.MockTransport(record),
    )
    return storage, requests


def ok(_: httpx.Request) -> httpx.Response:
    return httpx.Response(200, json={"Key": "resumes/x"})


def test_uploads_without_overwriting() -> None:
    storage, requests = make_storage(ok)

    storage.upload("user-1/resume-1.pdf", b"%PDF-data", "application/pdf")

    [request] = requests
    assert request.method == "POST"
    assert str(request.url) == f"{OBJECT_URL}/user-1/resume-1.pdf"
    assert request.content == b"%PDF-data"
    assert request.headers["content-type"] == "application/pdf"
    assert request.headers["x-upsert"] == "false"


SIGNED_PATH = "/object/sign/resumes/user-1/resume-1.pdf?token=abc.def"


def signed(_: httpx.Request) -> httpx.Response:
    return httpx.Response(200, json={"signedURL": SIGNED_PATH})


def test_signs_a_download_link_that_names_the_file() -> None:
    storage, requests = make_storage(signed)

    url = storage.create_download_url("user-1/resume-1.pdf", "Cara Khan CV.pdf", 60)

    [request] = requests
    assert request.method == "POST"
    assert str(request.url) == f"{SIGN_URL}/user-1/resume-1.pdf"
    assert json.loads(request.content) == {"expiresIn": 60}
    assert url == (
        f"https://project.supabase.co/storage/v1{SIGNED_PATH}"
        "&download=Cara%20Khan%20CV.pdf"
    )


def test_the_download_name_cannot_add_query_parameters() -> None:
    storage, _ = make_storage(signed)

    url = storage.create_download_url("a.pdf", "x&token=evil#?.pdf", 60)

    assert url.endswith("&download=x%26token%3Devil%23%3F.pdf")


@pytest.mark.parametrize(
    "body",
    [b"not json", b"[]", b'{"signedURL": null}', b'{"signedURL": "https://evil"}'],
    ids=["not-json", "not-object", "missing", "absolute"],
)
def test_a_malformed_sign_response_raises_storage_error(body: bytes) -> None:
    storage, _ = make_storage(lambda _: httpx.Response(200, content=body))

    with pytest.raises(StorageError):
        storage.create_download_url("a.pdf", "a.pdf", 60)


def test_deletes() -> None:
    storage, requests = make_storage(ok)

    storage.delete("user-1/resume-1.pdf")

    assert requests[0].method == "DELETE"
    assert str(requests[0].url) == f"{OBJECT_URL}/user-1/resume-1.pdf"


def test_legacy_jwt_keys_are_sent_in_both_headers() -> None:
    storage, requests = make_storage(ok, key=LEGACY_KEY)

    storage.delete("a.pdf")

    assert requests[0].headers["apikey"] == LEGACY_KEY
    assert requests[0].headers["authorization"] == f"Bearer {LEGACY_KEY}"


def test_new_secret_keys_are_sent_as_apikey_only() -> None:
    storage, requests = make_storage(ok, key=SECRET_KEY)

    storage.delete("a.pdf")

    assert requests[0].headers["apikey"] == SECRET_KEY
    assert "authorization" not in requests[0].headers


def test_path_characters_are_encoded() -> None:
    storage, requests = make_storage(ok)

    storage.delete("folder/name with space#1.pdf")

    assert requests[0].url.raw_path == (
        b"/storage/v1/object/resumes/folder/name%20with%20space%231.pdf"
    )


@pytest.mark.parametrize("status_code", [400, 401, 404, 500])
def test_error_responses_raise_storage_error_with_the_reason(status_code: int) -> None:
    body = json.dumps({"error": "Bucket not found", "message": "Bucket not found"})
    storage, _ = make_storage(lambda _: httpx.Response(status_code, content=body))

    with pytest.raises(StorageError) as caught:
        storage.create_download_url("a.pdf", "a.pdf", 60)

    assert str(caught.value) == f"File storage answered {status_code}: Bucket not found"


def test_the_reason_is_logged_and_kept_short(caplog: pytest.LogCaptureFixture) -> None:
    body = json.dumps({"message": "x" * 1000})
    storage, _ = make_storage(lambda _: httpx.Response(400, content=body))

    with pytest.raises(StorageError):
        storage.upload("a.pdf", b"data", "application/pdf")

    [record] = [
        r for r in caplog.records if r.getMessage() == "Storage request rejected"
    ]
    assert record.status_code == 400
    assert record.reason == "x" * 200


def test_a_non_json_error_body_falls_back_to_the_status_phrase() -> None:
    storage, _ = make_storage(lambda _: httpx.Response(502, content=b"<html>"))

    with pytest.raises(StorageError, match="502: Bad Gateway"):
        storage.create_download_url("a.pdf", "a.pdf", 60)


def test_network_errors_raise_storage_error() -> None:
    def unreachable(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("no route", request=request)

    storage, _ = make_storage(unreachable)

    with pytest.raises(StorageError):
        storage.upload("a.pdf", b"x", "application/pdf")


def test_the_key_is_never_logged(caplog: pytest.LogCaptureFixture) -> None:
    storage, _ = make_storage(lambda _: httpx.Response(500))

    with pytest.raises(StorageError):
        storage.create_download_url("a.pdf", "a.pdf", 60)

    logged = " ".join(f"{r.getMessage()} {r.__dict__}" for r in caplog.records)
    assert "Storage request rejected" in logged
    assert LEGACY_KEY not in logged
