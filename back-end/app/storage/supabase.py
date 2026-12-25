import logging
from urllib.parse import quote

import httpx

from app.storage.base import StorageError

logger = logging.getLogger(__name__)


def _auth_headers(service_key: str) -> dict[str, str]:
    # Legacy service_role keys are JWTs and go in both headers. The newer
    # `sb_secret_...` keys are not JWTs: the gateway accepts them in `apikey` only.
    headers = {"apikey": service_key}
    if service_key.startswith("eyJ"):
        headers["Authorization"] = f"Bearer {service_key}"
    return headers


_MAX_REASON_LENGTH = 200


def _error_reason(response: httpx.Response) -> str:
    """Supabase's short explanation, e.g. "Bucket not found". Its error bodies
    never echo request headers, so the key cannot leak through here."""
    try:
        body = response.json()
    except ValueError:
        return response.reason_phrase
    if not isinstance(body, dict):
        return response.reason_phrase
    reason = body.get("message") or body.get("error") or response.reason_phrase
    return str(reason)[:_MAX_REASON_LENGTH]


def _signed_path(response: httpx.Response) -> str:
    """The `/object/sign/...?token=...` path from a sign response."""
    try:
        signed_path = response.json().get("signedURL")
    except ValueError, AttributeError:
        signed_path = None
    if not isinstance(signed_path, str) or not signed_path.startswith("/"):
        logger.error("Storage sign response had no signed URL")
        raise StorageError("File storage did not return a signed URL")
    return signed_path


class SupabaseStorage:
    """Supabase Storage REST API client for a single private bucket."""

    def __init__(
        self,
        *,
        base_url: str,
        service_key: str,
        bucket: str,
        timeout: float,
        transport: httpx.BaseTransport | None = None,
    ) -> None:
        self._bucket = bucket
        self._storage_url = f"{base_url.rstrip('/')}/storage/v1"
        self._client = httpx.Client(
            base_url=f"{self._storage_url}/",
            headers=_auth_headers(service_key),
            timeout=timeout,
            transport=transport,
        )

    def upload(self, path: str, data: bytes, content_type: str) -> None:
        self._request(
            "POST",
            self._object_url("object", path),
            content=data,
            headers={"Content-Type": content_type, "x-upsert": "false"},
        )

    def create_download_url(self, path: str, file_name: str, expires_in: int) -> str:
        response = self._request(
            "POST",
            self._object_url("object/sign", path),
            json={"expiresIn": expires_in},
        )
        signed_path = _signed_path(response)
        # Storage answers `download=<name>` with Content-Disposition: attachment.
        separator = "&" if "?" in signed_path else "?"
        return (
            f"{self._storage_url}{signed_path}"
            f"{separator}download={quote(file_name, safe='')}"
        )

    def delete(self, path: str) -> None:
        self._request("DELETE", self._object_url("object", path))

    def close(self) -> None:
        self._client.close()

    def _object_url(self, prefix: str, path: str) -> str:
        return f"{prefix}/{quote(self._bucket)}/{quote(path)}"

    def _request(self, method: str, url: str, **kwargs: object) -> httpx.Response:
        try:
            response = self._client.request(method, url, **kwargs)  # type: ignore[arg-type]
        except httpx.HTTPError as exc:
            logger.error(
                "Storage request failed",
                extra={"method": method, "error": type(exc).__name__},
            )
            raise StorageError("File storage is unreachable") from exc
        if response.is_error:
            reason = _error_reason(response)
            logger.error(
                "Storage request rejected",
                extra={
                    "method": method,
                    "status_code": response.status_code,
                    "reason": reason,
                },
            )
            raise StorageError(
                f"File storage answered {response.status_code}: {reason}"
            )
        return response
