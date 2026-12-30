"""Checks with the real Sentence-BERT model. Slow, and the first run downloads
about 90 MB, so they run only when asked for:

    uv run --group ai pytest -m model
"""

import math

import pytest

from app.ai.embedding import SbertEmbedder
from app.ai.scoring import CandidateProfile, JobRequirements, MatchScorer

pytestmark = pytest.mark.model
pytest.importorskip("sentence_transformers")

MINILM_DIMENSIONS = 384

JOB = JobRequirements(
    title="Frontend Engineer",
    description="Build responsive web interfaces in React and TypeScript.",
)


@pytest.fixture(scope="module")
def embedder() -> SbertEmbedder:
    return SbertEmbedder()


def _profile(text: str) -> CandidateProfile:
    return CandidateProfile(
        skills=[], total_experience_years=0.0, highest_education=None, resume_text=text
    )


def test_vectors_are_unit_length(embedder: SbertEmbedder) -> None:
    (vector,) = embedder.embed(["React developer"])

    assert len(vector) == MINILM_DIMENSIONS
    assert math.sqrt(sum(v * v for v in vector)) == pytest.approx(1.0, abs=1e-5)


def test_related_wording_scores_above_unrelated(embedder: SbertEmbedder) -> None:
    # No shared keywords: "UI developer" vs "Frontend Engineer".
    scorer = MatchScorer(embedder)
    related = scorer.score(
        JOB, _profile("UI developer creating single-page apps with modern JS.")
    )
    unrelated = scorer.score(
        JOB, _profile("Chartered accountant managing payroll and tax audits.")
    )

    assert related.semantic > unrelated.semantic


def test_scores_are_repeatable(embedder: SbertEmbedder) -> None:
    scorer = MatchScorer(embedder)
    profile = _profile("Frontend engineer with React and TypeScript.")

    assert scorer.score(JOB, profile) == scorer.score(JOB, profile)
