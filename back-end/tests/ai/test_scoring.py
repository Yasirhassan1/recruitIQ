import pytest

from app.ai.scoring import (
    EDUCATION_ONE_LEVEL_BELOW_SCORE,
    MAX_CHUNKS,
    WEIGHTS,
    WORDS_PER_CHUNK,
    CandidateProfile,
    JobRequirements,
    MatchScorer,
)
from app.models.education import EducationLevel
from tests.fakes import HashingEmbedder

JOB = JobRequirements(
    title="Frontend Engineer",
    description="Build our React and TypeScript web app with the design team.",
    required_skills=["ReactJS", "TypeScript", "GraphQL", "Kafka"],
    min_experience_years=4,
    required_education=EducationLevel.BACHELOR,
)
RESUME_TEXT = (
    "Frontend engineer building React and TypeScript web apps. "
    "Streams events with Kafka."
)
CANDIDATE = CandidateProfile(
    skills=["React", "TypeScript"],
    total_experience_years=3.0,
    highest_education=EducationLevel.BACHELOR,
    resume_text=RESUME_TEXT,
)


@pytest.fixture
def scorer() -> MatchScorer:
    return MatchScorer(HashingEmbedder())


def candidate(**changes: object) -> CandidateProfile:
    values = {
        "skills": CANDIDATE.skills,
        "total_experience_years": CANDIDATE.total_experience_years,
        "highest_education": CANDIDATE.highest_education,
        "resume_text": CANDIDATE.resume_text,
        **changes,
    }
    return CandidateProfile(**values)  # type: ignore[arg-type]


def job(**changes: object) -> JobRequirements:
    values = {
        "title": JOB.title,
        "description": JOB.description,
        "required_skills": JOB.required_skills,
        "min_experience_years": JOB.min_experience_years,
        "required_education": JOB.required_education,
        **changes,
    }
    return JobRequirements(**values)  # type: ignore[arg-type]


class TestSkills:
    def test_counts_dictionary_matches_and_plain_mentions(
        self, scorer: MatchScorer
    ) -> None:
        result = scorer.score(JOB, CANDIDATE)

        # ReactJS = React (alias); Kafka is not in the dictionary but is in the text.
        assert result.explanation["matched_skills"] == [
            "ReactJS",
            "TypeScript",
            "Kafka",
        ]
        assert result.explanation["missing_skills"] == ["GraphQL"]
        assert result.skills == 75

    def test_no_required_skills_leaves_the_part_out(self, scorer: MatchScorer) -> None:
        result = scorer.score(job(required_skills=[]), CANDIDATE)

        assert result.skills is None
        assert "skills" not in result.weights
        assert "matched_skills" not in result.explanation


class TestExperience:
    @pytest.mark.parametrize(
        ("years", "required", "expected"),
        [(3.0, 4, 75), (4.0, 4, 100), (9.0, 4, 100), (0.0, 4, 0), (0.0, 0, 100)],
    )
    def test_years_against_the_minimum(
        self, scorer: MatchScorer, years: float, required: int, expected: int
    ) -> None:
        result = scorer.score(
            job(min_experience_years=required), candidate(total_experience_years=years)
        )

        assert result.experience == expected
        assert result.explanation["candidate_years"] == years
        assert result.explanation["required_years"] == required

    def test_no_minimum_leaves_the_part_out(self, scorer: MatchScorer) -> None:
        result = scorer.score(job(min_experience_years=None), CANDIDATE)

        assert result.experience is None
        assert "experience" not in result.weights


class TestEducation:
    @pytest.mark.parametrize(
        ("highest", "expected"),
        [
            (EducationLevel.DOCTORATE, 100),
            (EducationLevel.BACHELOR, 100),
            (EducationLevel.ASSOCIATE, EDUCATION_ONE_LEVEL_BELOW_SCORE),
            (EducationLevel.HIGH_SCHOOL, 0),
            (None, 0),
        ],
    )
    def test_highest_degree_against_the_requirement(
        self, scorer: MatchScorer, highest: EducationLevel | None, expected: int
    ) -> None:
        result = scorer.score(JOB, candidate(highest_education=highest))

        assert result.education == expected

    def test_no_requirement_leaves_the_part_out(self, scorer: MatchScorer) -> None:
        result = scorer.score(job(required_education=None), CANDIDATE)

        assert result.education is None
        assert "education" not in result.weights
        assert result.explanation["candidate_education"] == "bachelor"


class TestSemantic:
    def test_closer_resumes_score_higher(self, scorer: MatchScorer) -> None:
        close = scorer.score(JOB, CANDIDATE)
        far = scorer.score(
            JOB, candidate(resume_text="Certified accountant handling payroll audits.")
        )

        assert close.semantic > far.semantic
        assert 0 <= far.semantic <= close.semantic <= 100
        assert close.explanation["similarity"] > far.explanation["similarity"]

    def test_empty_resume_text_scores_zero(self, scorer: MatchScorer) -> None:
        assert scorer.score(JOB, candidate(resume_text="")).semantic == 0

    def test_long_texts_are_embedded_in_bounded_chunks(self) -> None:
        embedder = HashingEmbedder()
        long_resume = " ".join(f"word{i}" for i in range(WORDS_PER_CHUNK * 20))

        MatchScorer(embedder).score(JOB, candidate(resume_text=long_resume))

        (batch,) = embedder.batches
        resume_chunks = batch[1:]
        assert len(resume_chunks) == MAX_CHUNKS
        assert all(len(chunk.split()) <= WORDS_PER_CHUNK for chunk in batch)


class TestOverall:
    def test_is_the_weighted_average_of_the_parts(self, scorer: MatchScorer) -> None:
        result = scorer.score(JOB, CANDIDATE)

        expected = (
            WEIGHTS["skills"] * 75
            + WEIGHTS["experience"] * 75
            + WEIGHTS["education"] * 100
            + WEIGHTS["semantic"] * result.semantic
        )
        assert result.overall == round(expected)
        assert result.weights == WEIGHTS

    def test_weights_of_missing_parts_are_shared_out(self, scorer: MatchScorer) -> None:
        result = scorer.score(
            job(required_skills=[], min_experience_years=None, required_education=None),
            CANDIDATE,
        )

        assert result.weights == {"semantic": 1.0}
        assert result.overall == result.semantic

    def test_weights_used_always_sum_to_one(self, scorer: MatchScorer) -> None:
        result = scorer.score(job(required_education=None), CANDIDATE)

        assert sum(result.weights.values()) == pytest.approx(1.0, abs=1e-3)
        assert result.weights["skills"] == pytest.approx(0.45 / 0.85, abs=1e-4)

    def test_a_perfect_match_scores_100(self, scorer: MatchScorer) -> None:
        text = f"{JOB.title}. Skills: ReactJS, TypeScript. {JOB.description}"
        perfect = scorer.score(
            job(required_skills=["ReactJS", "TypeScript"]),
            candidate(resume_text=text, total_experience_years=10.0),
        )

        assert perfect.overall == 100

    def test_the_same_inputs_always_give_the_same_score(
        self, scorer: MatchScorer
    ) -> None:
        assert scorer.score(JOB, CANDIDATE) == scorer.score(JOB, CANDIDATE)
        assert scorer.score(JOB, CANDIDATE) == MatchScorer(HashingEmbedder()).score(
            JOB, CANDIDATE
        )

    def test_every_part_stays_within_0_and_100(self, scorer: MatchScorer) -> None:
        result = scorer.score(JOB, CANDIDATE)

        for part in (
            result.overall,
            result.skills,
            result.experience,
            result.education,
            result.semantic,
        ):
            assert part is not None
            assert 0 <= part <= 100

    def test_version_names_the_embedder(self, scorer: MatchScorer) -> None:
        assert scorer.version == "match-1+hashing-test"
