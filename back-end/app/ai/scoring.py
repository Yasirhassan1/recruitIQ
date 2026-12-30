"""Explainable candidate-job scoring.

The overall score is a weighted average of four parts, each 0-100:

- skills: the share of the job's required skills the resume shows;
- experience: years worked against the job's minimum, capped at 100;
- education: whether the highest degree meets the job's requirement;
- semantic: how close the resume is in meaning to the job (Sentence-BERT).

A part the job does not ask for is left out, and its weight is shared among
the others in proportion. The weights used and the facts behind each part are
returned, so a recruiter can see why a candidate scored as they did.
"""

import math
from collections.abc import Sequence
from dataclasses import dataclass, field
from typing import Any

from app.ai.embedding import Embedder
from app.ai.skills import canonical_skill, mentions
from app.models.education import EducationLevel

SCORER_VERSION = "match-1"

WEIGHTS: dict[str, float] = {
    "skills": 0.45,
    "experience": 0.25,
    "education": 0.15,
    "semantic": 0.15,
}
MAX_SCORE = 100
# One degree level short of the requirement earns partial credit.
EDUCATION_ONE_LEVEL_BELOW_SCORE = 50
# Cosine similarity between Sentence-BERT vectors rarely leaves this band for
# resumes and job ads: below the floor scores 0, above the ceiling 100.
# To be recalibrated against labelled data in the evaluation phase.
SEMANTIC_SIMILARITY_FLOOR = 0.10
SEMANTIC_SIMILARITY_CEILING = 0.70
# MiniLM reads at most 256 word pieces, so long texts are embedded in chunks
# and averaged.
WORDS_PER_CHUNK = 180
# Enough for a long resume; the rest is usually references and hobbies.
MAX_CHUNKS = 8


@dataclass(frozen=True, slots=True)
class JobRequirements:
    title: str
    description: str
    required_skills: Sequence[str] = ()
    min_experience_years: int | None = None
    required_education: EducationLevel | None = None


@dataclass(frozen=True, slots=True)
class CandidateProfile:
    skills: Sequence[str]
    total_experience_years: float
    highest_education: EducationLevel | None
    # The resume text, for meaning and for skills missing from the dictionary.
    resume_text: str


@dataclass(frozen=True, slots=True)
class MatchScore:
    overall: int
    skills: int | None
    experience: int | None
    education: int | None
    semantic: int
    weights: dict[str, float]
    explanation: dict[str, Any] = field(default_factory=dict)


def _percent(fraction: float) -> int:
    return round(max(0.0, min(1.0, fraction)) * MAX_SCORE)


def _skills_part(
    job: JobRequirements, candidate: CandidateProfile
) -> tuple[int | None, dict[str, Any]]:
    if not job.required_skills:
        return None, {}
    known = set(candidate.skills)
    matched: list[str] = []
    missing: list[str] = []
    for skill in job.required_skills:
        canonical = canonical_skill(skill)
        found = (canonical is not None and canonical in known) or mentions(
            candidate.resume_text, skill
        )
        (matched if found else missing).append(skill)
    score = _percent(len(matched) / len(job.required_skills))
    return score, {"matched_skills": matched, "missing_skills": missing}


def _experience_part(
    job: JobRequirements, candidate: CandidateProfile
) -> tuple[int | None, dict[str, Any]]:
    facts = {"candidate_years": candidate.total_experience_years}
    required = job.min_experience_years
    if required is None:
        return None, facts
    facts["required_years"] = required
    if required == 0:
        return MAX_SCORE, facts
    return _percent(candidate.total_experience_years / required), facts


def _education_part(
    job: JobRequirements, candidate: CandidateProfile
) -> tuple[int | None, dict[str, Any]]:
    highest = candidate.highest_education
    facts: dict[str, Any] = {"candidate_education": highest.value if highest else None}
    required = job.required_education
    if required is None:
        return None, facts
    facts["required_education"] = required.value
    if highest is None:
        return 0, facts
    if highest.rank >= required.rank:
        return MAX_SCORE, facts
    if highest.rank == required.rank - 1:
        return EDUCATION_ONE_LEVEL_BELOW_SCORE, facts
    return 0, facts


def _chunks(text: str) -> list[str]:
    words = text.split()[: WORDS_PER_CHUNK * MAX_CHUNKS]
    return [
        " ".join(words[start : start + WORDS_PER_CHUNK])
        for start in range(0, len(words), WORDS_PER_CHUNK)
    ]


def _unit_mean(vectors: Sequence[Sequence[float]]) -> list[float]:
    mean = [sum(values) / len(vectors) for values in zip(*vectors, strict=True)]
    norm = math.sqrt(sum(value * value for value in mean))
    return [value / norm for value in mean] if norm else mean


def _job_text(job: JobRequirements) -> str:
    skills = ", ".join(job.required_skills)
    return f"{job.title}. {f'Skills: {skills}. ' if skills else ''}{job.description}"


class MatchScorer:
    """Scores how well a candidate fits a job. Deterministic for a given
    embedder: the same inputs always give the same score."""

    def __init__(self, embedder: Embedder) -> None:
        self._embedder = embedder
        self.version = f"{SCORER_VERSION}+{embedder.version}"

    def score(self, job: JobRequirements, candidate: CandidateProfile) -> MatchScore:
        skills, skill_facts = _skills_part(job, candidate)
        experience, experience_facts = _experience_part(job, candidate)
        education, education_facts = _education_part(job, candidate)
        similarity = self._similarity(_job_text(job), candidate.resume_text)
        semantic = _percent(
            (similarity - SEMANTIC_SIMILARITY_FLOOR)
            / (SEMANTIC_SIMILARITY_CEILING - SEMANTIC_SIMILARITY_FLOOR)
        )
        parts = {
            "skills": skills,
            "experience": experience,
            "education": education,
            "semantic": semantic,
        }
        present = {name: value for name, value in parts.items() if value is not None}
        total_weight = sum(WEIGHTS[name] for name in present)
        weights = {name: round(WEIGHTS[name] / total_weight, 4) for name in present}
        overall = round(
            sum(WEIGHTS[name] * value for name, value in present.items()) / total_weight
        )
        return MatchScore(
            overall=overall,
            skills=skills,
            experience=experience,
            education=education,
            semantic=semantic,
            weights=weights,
            explanation={
                **skill_facts,
                **experience_facts,
                **education_facts,
                "similarity": round(similarity, 4),
            },
        )

    def _similarity(self, job_text: str, resume_text: str) -> float:
        job_chunks, resume_chunks = _chunks(job_text), _chunks(resume_text)
        if not job_chunks or not resume_chunks:
            return 0.0
        vectors = self._embedder.embed([*job_chunks, *resume_chunks])
        job_vector = _unit_mean(vectors[: len(job_chunks)])
        resume_vector = _unit_mean(vectors[len(job_chunks) :])
        return sum(a * b for a, b in zip(job_vector, resume_vector, strict=True))
