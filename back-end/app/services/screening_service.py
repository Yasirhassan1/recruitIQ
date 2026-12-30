"""AI screening: parsing resumes into profiles and scoring applications.

Runs in the worker process, one task at a time. Methods never commit: the
worker commits their work together with marking the task done.
"""

import logging
import uuid
from dataclasses import asdict
from datetime import timedelta
from typing import NoReturn

from sqlalchemy.orm import Session

from app.ai.scoring import CandidateProfile, JobRequirements, MatchScorer
from app.ai.types import ParsedResume, ResumeParser
from app.core.exceptions import TaskNotReadyError
from app.models.ai_task import AiTaskKind
from app.models.application import Application
from app.models.application_score import ApplicationScore
from app.models.job import Job
from app.models.resume import Resume
from app.models.resume_profile import ResumeProfile
from app.repositories.ai_task_repository import AiTaskRepository
from app.repositories.application_repository import ApplicationRepository
from app.repositories.application_score_repository import ApplicationScoreRepository
from app.repositories.resume_profile_repository import ResumeProfileRepository

logger = logging.getLogger(__name__)

# How long a score waits for its resume's parse before trying again.
WAIT_FOR_PROFILE = timedelta(seconds=15)


class ResumeNotParsedError(Exception):
    """The resume an application was sent with could not be parsed."""


def _profile_values(parsed: ParsedResume, parser_version: str) -> dict[str, object]:
    return {
        "skills": list(parsed.skills),
        "experiences": [
            {
                "title": job.title,
                "organization": job.organization,
                "start": str(job.start),
                "end": str(job.end) if job.end else None,
            }
            for job in parsed.experiences
        ],
        "education": [
            {**asdict(item), "level": item.level.value} for item in parsed.education
        ],
        "highest_education": parsed.highest_education,
        "total_experience_years": parsed.total_experience_years,
        "parser_version": parser_version,
    }


def _requirements(job: Job) -> JobRequirements:
    return JobRequirements(
        title=job.title,
        description=job.description,
        required_skills=tuple(job.required_skills),
        min_experience_years=job.min_experience_years,
        required_education=job.required_education,
    )


class ScreeningService:
    def __init__(
        self, session: Session, parser: ResumeParser, scorer: MatchScorer
    ) -> None:
        self._session = session
        self._parser = parser
        self._scorer = scorer
        self._applications = ApplicationRepository(session)
        self._profiles = ResumeProfileRepository(session)
        self._scores = ApplicationScoreRepository(session)
        self._tasks = AiTaskRepository(session)

    def parse_resume(self, resume_id: uuid.UUID) -> None:
        """Build (or rebuild) a resume's profile, then re-score every
        application sent with it. A deleted resume is skipped."""
        resume = self._session.get(Resume, resume_id)
        if resume is None:
            return
        values = _profile_values(
            self._parser.parse(resume.extracted_text), self._parser.version
        )
        profile = self._profiles.get_for_resume(resume_id) or ResumeProfile(
            resume_id=resume_id
        )
        for name, value in values.items():
            setattr(profile, name, value)
        self._profiles.save(profile)
        self._tasks.enqueue(
            AiTaskKind.SCORE_APPLICATION, self._applications.ids_for_resume(resume_id)
        )
        logger.info("Resume parsed", extra={"resume_id": str(resume_id)})

    def score_application(self, application_id: uuid.UUID) -> None:
        """Score an application against its job, and move it from New to AI
        Screened. Re-scoring never changes a stage a recruiter has set."""
        application = self._session.get(Application, application_id)
        if application is None or application.resume_id is None:
            return
        resume_id = application.resume_id
        profile = self._profiles.get_for_resume(resume_id)
        if profile is None:
            self._wait_for_profile(resume_id)
        job = self._session.get_one(Job, application.job_id)
        resume = self._session.get_one(Resume, resume_id)

        result = self._scorer.score(
            _requirements(job),
            CandidateProfile(
                skills=profile.skills,
                total_experience_years=profile.total_experience_years,
                highest_education=profile.highest_education,
                resume_text=resume.extracted_text,
            ),
        )
        score = self._scores.get_for_application(application_id) or ApplicationScore(
            application_id=application_id
        )
        score.overall = result.overall
        score.skills = result.skills
        score.experience = result.experience
        score.education = result.education
        score.semantic = result.semantic
        score.weights = result.weights
        score.explanation = result.explanation
        score.scorer_version = self._scorer.version
        self._scores.save(score)
        self._applications.mark_screened_if_new(application_id)
        logger.info("Application scored", extra={"application_id": str(application_id)})

    def _wait_for_profile(self, resume_id: uuid.UUID) -> NoReturn:
        """Postpone until the resume is parsed, or fail if it
        cannot be."""
        if self._tasks.has_unfinished(AiTaskKind.PARSE_RESUME, resume_id):
            raise TaskNotReadyError(WAIT_FOR_PROFILE)
        if self._tasks.has_failed(AiTaskKind.PARSE_RESUME, resume_id):
            raise ResumeNotParsedError
        # Uploaded before screening existed, so never queued: parse it now.
        self._tasks.enqueue(AiTaskKind.PARSE_RESUME, [resume_id])
        raise TaskNotReadyError(WAIT_FOR_PROFILE)


def queue_unscreened(session: Session) -> tuple[int, int]:
    """Queue screening for data from before it existed: resumes with no
    profile, and parsed resumes' applications with no score. Returns how many
    of each were queued. Does not commit."""
    resume_ids = ResumeProfileRepository(session).resume_ids_without_profile()
    application_ids = ApplicationScoreRepository(session).unscored_ids_with_profile()
    tasks = AiTaskRepository(session)
    tasks.enqueue(AiTaskKind.PARSE_RESUME, resume_ids)
    tasks.enqueue(AiTaskKind.SCORE_APPLICATION, application_ids)
    return len(resume_ids), len(application_ids)
