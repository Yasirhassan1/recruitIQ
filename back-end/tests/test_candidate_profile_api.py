import logging

import pytest
from fastapi.testclient import TestClient

from app.models.candidate_profile import HEADLINE_MAX_LENGTH, URL_MAX_LENGTH
from app.models.job import Job, JobStatus
from app.models.user import User, UserRole
from tests.conftest import ApplicationFactory, JobFactory, UserFactory
from tests.helpers import auth_headers

PROFILE_URL = "/api/v1/candidate/profile"

EMPTY_PROFILE = {
    "headline": None,
    "location": None,
    "phone": None,
    "linkedin_url": None,
    "website_url": None,
    "updated_at": None,
}

FULL_PROFILE = {
    "headline": "Frontend developer",
    "location": "Skardu, Gilgit-Baltistan",
    "phone": "+92 300 1234567",
    "linkedin_url": "https://www.linkedin.com/in/cara-khan",
    "website_url": "https://cara.dev",
}


@pytest.fixture
def candidate(user_factory: UserFactory) -> User:
    return user_factory(email="cara@example.com", full_name="Cara Khan")


@pytest.fixture
def recruiter(user_factory: UserFactory) -> User:
    return user_factory(email="rita@example.com", role=UserRole.RECRUITER)


def save(client: TestClient, payload: dict, email: str = "cara@example.com"):
    return client.put(PROFILE_URL, json=payload, headers=auth_headers(client, email))


def without_timestamp(body: dict) -> dict:
    return {key: value for key, value in body.items() if key != "updated_at"}


def field_errors(response) -> dict[str, str]:
    return {
        detail["field"]: detail["message"]
        for detail in response.json()["error"]["details"]
    }


def test_a_new_candidate_has_an_empty_profile(
    client: TestClient, candidate: User
) -> None:
    response = client.get(PROFILE_URL, headers=auth_headers(client, candidate.email))

    assert response.status_code == 200
    assert response.json() == EMPTY_PROFILE


def test_saves_and_returns_the_profile(client: TestClient, candidate: User) -> None:
    saved = save(client, FULL_PROFILE)

    assert saved.status_code == 200
    assert without_timestamp(saved.json()) == FULL_PROFILE
    assert saved.json()["updated_at"] is not None
    fetched = client.get(PROFILE_URL, headers=auth_headers(client, candidate.email))
    assert fetched.json() == saved.json()


def test_trims_text_and_completes_web_addresses(
    client: TestClient, candidate: User
) -> None:
    response = save(
        client,
        {
            "headline": "  Frontend developer  ",
            "linkedin_url": " linkedin.com/in/cara-khan ",
            "website_url": "cara.dev",
        },
    )

    assert without_timestamp(response.json()) == {
        **without_timestamp(EMPTY_PROFILE),
        "headline": "Frontend developer",
        "linkedin_url": "https://linkedin.com/in/cara-khan",
        "website_url": "https://cara.dev",
    }


def test_saving_replaces_the_whole_profile(client: TestClient, candidate: User) -> None:
    save(client, FULL_PROFILE)

    response = save(client, {"headline": "Designer", "phone": "  "})

    assert without_timestamp(response.json()) == {
        **without_timestamp(EMPTY_PROFILE),
        "headline": "Designer",
    }


@pytest.mark.parametrize(
    ("field", "value", "message"),
    [
        (
            "phone",
            "12345",
            "Enter a phone number of 7 to 15 digits, optionally starting with +",
        ),
        (
            "phone",
            "call me maybe",
            "Enter a phone number of 7 to 15 digits, optionally starting with +",
        ),
        ("linkedin_url", "https://example.com/in/cara", "Enter a linkedin.com address"),
        (
            "linkedin_url",
            "https://notlinkedin.com/in/x",
            "Enter a linkedin.com address",
        ),
        ("website_url", "javascript:alert(1)", "Enter a valid web address"),
        ("website_url", "ftp://cara.dev", "Enter a valid web address"),
        ("website_url", "https://cara.dev/my page", "Enter a valid web address"),
        (
            "website_url",
            "https://cara.dev/" + "a" * URL_MAX_LENGTH,
            f"Web address must be at most {URL_MAX_LENGTH} characters",
        ),
        (
            "headline",
            "x" * (HEADLINE_MAX_LENGTH + 1),
            f"String should have at most {HEADLINE_MAX_LENGTH} characters",
        ),
    ],
)
def test_rejects_invalid_values_with_a_clear_message(
    client: TestClient, candidate: User, field: str, value: str, message: str
) -> None:
    response = save(client, {field: value})

    assert response.status_code == 422
    assert field_errors(response) == {f"body.{field}": message}
    profile = client.get(PROFILE_URL, headers=auth_headers(client, candidate.email))
    assert profile.json() == EMPTY_PROFILE


def test_rejects_unknown_fields(client: TestClient, candidate: User) -> None:
    response = save(client, {"headline": "Dev", "email": "x@example.com"})

    assert response.status_code == 422


def test_recruiters_have_no_candidate_profile(
    client: TestClient, recruiter: User
) -> None:
    headers = auth_headers(client, recruiter.email)

    assert client.get(PROFILE_URL, headers=headers).status_code == 403
    assert client.put(PROFILE_URL, json={}, headers=headers).status_code == 403


def test_requires_sign_in(client: TestClient) -> None:
    assert client.get(PROFILE_URL).status_code == 401
    assert client.put(PROFILE_URL, json={}).status_code == 401


def test_each_candidate_sees_only_their_own_profile(
    client: TestClient, user_factory: UserFactory, candidate: User
) -> None:
    save(client, FULL_PROFILE)
    other = user_factory(email="omar@example.com")

    response = client.get(PROFILE_URL, headers=auth_headers(client, other.email))

    assert response.json() == EMPTY_PROFILE


def test_never_logs_the_profile(
    client: TestClient, candidate: User, caplog: pytest.LogCaptureFixture
) -> None:
    with caplog.at_level(logging.DEBUG):
        save(client, FULL_PROFILE)

    logged = " ".join(
        f"{record.getMessage()} {record.__dict__}" for record in caplog.records
    )
    assert "Candidate profile saved" in logged
    for value in FULL_PROFILE.values():
        assert value not in logged


class TestRecruiterView:
    @pytest.fixture
    def job(self, job_factory: JobFactory, recruiter: User) -> Job:
        return job_factory(recruiter, status=JobStatus.PUBLISHED)

    def screening(self, client: TestClient, application_id: object, email: str):
        return client.get(
            f"/api/v1/recruiter/applications/{application_id}/screening",
            headers=auth_headers(client, email),
        )

    def test_recruiter_sees_an_applicants_profile(
        self,
        client: TestClient,
        application_factory: ApplicationFactory,
        candidate: User,
        recruiter: User,
        job: Job,
    ) -> None:
        save(client, FULL_PROFILE)
        application = application_factory(job, candidate)

        response = self.screening(client, application.id, recruiter.email)

        assert response.status_code == 200
        assert without_timestamp(response.json()["candidate_profile"]) == (FULL_PROFILE)

    def test_an_empty_profile_is_sent_as_empty_fields(
        self,
        client: TestClient,
        application_factory: ApplicationFactory,
        candidate: User,
        recruiter: User,
        job: Job,
    ) -> None:
        application = application_factory(job, candidate)

        response = self.screening(client, application.id, recruiter.email)

        assert response.json()["candidate_profile"] == EMPTY_PROFILE

    def test_other_recruiters_cannot_see_it(
        self,
        client: TestClient,
        user_factory: UserFactory,
        application_factory: ApplicationFactory,
        candidate: User,
        job: Job,
    ) -> None:
        save(client, FULL_PROFILE)
        application = application_factory(job, candidate)
        other = user_factory(email="omar@example.com", role=UserRole.RECRUITER)

        response = self.screening(client, application.id, other.email)

        assert response.status_code == 404
        assert "cara.dev" not in response.text
