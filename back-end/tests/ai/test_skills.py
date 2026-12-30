import pytest

from app.ai.skills import SKILLS, canonical_skill, find_skills, mentions


class TestFindSkills:
    def test_finds_skills_by_name_and_alias_in_dictionary_order(self) -> None:
        text = "Worked with reactjs, Postgres and k8s; some Python."

        assert find_skills(text) == ["Python", "React", "PostgreSQL", "Kubernetes"]

    @pytest.mark.parametrize(
        ("text", "expected"),
        [
            ("C++ and C# on .NET", ["C++", "C#", "ASP.NET"]),
            ("ASP.NET Core services", ["ASP.NET"]),
            ("Node.js.", ["Node.js"]),
            ("CI/CD pipelines", ["CI/CD"]),
            ("UI/UX design", ["UI/UX Design"]),
        ],
    )
    def test_handles_names_with_symbols(self, text: str, expected: list[str]) -> None:
        assert find_skills(text) == expected

    @pytest.mark.parametrize(
        "text",
        [
            "JavaScriptCore internals",  # inside a longer word
            "Kafkaesque",
            "MySQLdb",
            "R&D department",
        ],
    )
    def test_ignores_names_inside_other_words(self, text: str) -> None:
        assert find_skills(text) == []

    def test_java_is_not_found_inside_javascript(self) -> None:
        assert find_skills("JavaScript developer") == ["JavaScript"]

    def test_the_longer_skill_claims_its_words(self) -> None:
        assert find_skills("React Native and Tailwind CSS") == [
            "React Native",
            "Tailwind CSS",
        ]
        assert find_skills("React Native and React") == ["React", "React Native"]

    @pytest.mark.parametrize(
        "text",
        [
            "I excel at teamwork",
            "a swift delivery",
            "go to market",
            "Go-to person",
            "built a graph node",
            "express interest",
            "rust on the pipes",
        ],
    )
    def test_ordinary_words_are_not_skills(self, text: str) -> None:
        assert set(find_skills(text)) <= {"Teamwork"}

    @pytest.mark.parametrize(
        ("text", "skill"),
        [
            ("Excel dashboards", "Excel"),
            ("Swift and SwiftUI", "Swift"),
            ("Services in Go", "Go"),
            ("Golang services", "Go"),
            ("Express middleware", "Express.js"),
            ("Rust CLI tools", "Rust"),
        ],
    )
    def test_ambiguous_names_count_when_written_as_the_skill(
        self, text: str, skill: str
    ) -> None:
        assert skill in find_skills(text)

    def test_empty_text_has_no_skills(self) -> None:
        assert find_skills("") == []


class TestCanonicalSkill:
    @pytest.mark.parametrize(
        ("name", "expected"),
        [
            ("ReactJS", "React"),
            ("  react  ", "React"),
            ("postgres", "PostgreSQL"),
            ("Golang", "Go"),
            ("Node", "Node.js"),
            ("Quantum Basket Weaving", None),
        ],
    )
    def test_maps_names_and_aliases(self, name: str, expected: str | None) -> None:
        assert canonical_skill(name) == expected

    def test_every_alias_belongs_to_exactly_one_skill(self) -> None:
        seen: dict[str, str] = {}
        for skill in SKILLS:
            for alias in {skill.name, *skill.aliases, *skill.exact_aliases}:
                key = " ".join(alias.casefold().split())
                assert seen.setdefault(key, skill.name) == skill.name, alias


class TestMentions:
    def test_matches_whole_terms_ignoring_case(self) -> None:
        assert mentions("Built Kafka streams", "kafka")
        assert mentions("Event   sourcing at scale", "event sourcing")

    def test_does_not_match_inside_words(self) -> None:
        assert not mentions("Kafkaesque", "Kafka")

    def test_blank_phrase_matches_nothing(self) -> None:
        assert not mentions("anything", "   ")
