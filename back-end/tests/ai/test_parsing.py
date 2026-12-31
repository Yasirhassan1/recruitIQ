from datetime import date

import pytest

from app.ai.parsing import RULE_BASED_PARSER_VERSION, RuleBasedParser
from app.ai.types import Education, Experience, ParsedResume, YearMonth
from app.models.education import EducationLevel

TODAY = date(2026, 12, 29)
NOW = YearMonth(2026, 12)


def parse(text: str) -> ParsedResume:
    return RuleBasedParser(today=lambda: TODAY).parse(text)


def jobs(text: str) -> list[tuple[str | None, str | None, YearMonth, YearMonth | None]]:
    return [
        (job.title, job.organization, job.start, job.end)
        for job in parse(text).experiences
    ]


FULL_RESUME = """Ayesha Khan
ayesha@example.com | +92 300 0000000

SUMMARY
Frontend engineer. Scrum Master certified.

WORK EXPERIENCE
Senior Frontend Engineer | Acme Corp | Jan 2022 - Present
• Led the move to Next.js
Frontend Developer
Globex, Lahore    06/2019 – 03/2022
- Built a React Native app

PROJECTS
Portfolio site 2016 - 2017

EDUCATION
BS Computer Science, University of the Punjab, 2015 - 2019
Intermediate (Pre-Engineering) — Punjab College, 2013 - 2015

SKILLS
React, TypeScript, Docker
"""


def test_version_is_recorded() -> None:
    assert RuleBasedParser().version == RULE_BASED_PARSER_VERSION


def test_parses_a_complete_resume() -> None:
    result = parse(FULL_RESUME)

    assert result.experiences == [
        Experience("Senior Frontend Engineer", "Acme Corp", YearMonth(2022, 1), None),
        Experience(
            "Frontend Developer", "Globex", YearMonth(2019, 6), YearMonth(2022, 3)
        ),
    ]
    assert result.education == [
        Education(
            EducationLevel.BACHELOR, "Computer Science", "University of the Punjab"
        ),
        Education(EducationLevel.HIGH_SCHOOL, "Pre-Engineering", "Punjab College"),
    ]
    assert result.highest_education is EducationLevel.BACHELOR
    # Jun 2019 to Dec 2026, overlap counted once; projects are not jobs.
    assert result.total_experience_years == 7.6
    assert {"React", "React Native", "Next.js", "TypeScript", "Docker"} <= set(
        result.skills
    )


def test_empty_text_gives_an_empty_profile() -> None:
    assert parse("") == ParsedResume()
    assert parse("").highest_education is None


class TestDates:
    @pytest.mark.parametrize(
        ("dates", "start", "end"),
        [
            ("Jan 2020 - Mar 2021", YearMonth(2020, 1), YearMonth(2021, 3)),
            ("January 2020 – March 2021", YearMonth(2020, 1), YearMonth(2021, 3)),
            ("Sept. 2020 — Feb, 2021", YearMonth(2020, 9), YearMonth(2021, 2)),
            ("01/2020 to 03/2021", YearMonth(2020, 1), YearMonth(2021, 3)),
            ("1-2020 until 12-2021", YearMonth(2020, 1), YearMonth(2021, 12)),
            ("2020 - 2021", YearMonth(2020, 7), YearMonth(2021, 7)),
            ("Mar 2020 - Present", YearMonth(2020, 3), None),
            ("2020 - current", YearMonth(2020, 7), None),
            ("2020 to date", YearMonth(2020, 7), None),
        ],
    )
    def test_reads_common_date_range_formats(
        self, dates: str, start: YearMonth, end: YearMonth | None
    ) -> None:
        text = f"Experience\nDeveloper | Acme | {dates}"

        assert jobs(text) == [("Developer", "Acme", start, end)]

    @pytest.mark.parametrize(
        "dates",
        [
            "2023 - 2021",  # ends before it starts
            "Jan 2027 - Present",  # starts in the future
            "Phone 0300-2020",  # not a range
        ],
    )
    def test_ignores_impossible_ranges(self, dates: str) -> None:
        assert jobs(f"Experience\nDeveloper | Acme | {dates}") == []


class TestJobHeaders:
    def test_title_and_employer_on_the_date_line(self) -> None:
        assert jobs("Experience\nData Analyst at Initech, 2018 - 2020")[0][:2] == (
            "Data Analyst",
            "Initech",
        )

    def test_brackets_in_a_title_are_kept_whole(self) -> None:
        assert jobs("Experience\nEngineer (Contract) | Initech | 2018 - 2020")[0][
            :2
        ] == ("Engineer (Contract)", "Initech")

    def test_title_above_employer_and_dates(self) -> None:
        text = "Experience\nData Analyst\nInitech, Karachi   2018 - 2020"

        assert jobs(text)[0][:2] == ("Data Analyst", "Initech")

    def test_header_line_above_dates_alone(self) -> None:
        text = "Experience\nData Analyst | Initech\n\n2018 - 2020"

        assert jobs(text)[0][:2] == ("Data Analyst", "Initech")

    def test_two_lines_above_dates_alone(self) -> None:
        text = "Experience\nData Analyst\nInitech\nMar 2018 - Jan 2020"

        assert jobs(text)[0][:2] == ("Data Analyst", "Initech")

    def test_does_not_borrow_the_previous_jobs_lines(self) -> None:
        text = (
            "Experience\nDeveloper | Acme | 2015 - 2017\n"
            "• Maintained the billing system for many regional customers\n"
            "2017 - 2019"
        )

        assert jobs(text)[1][:2] == (None, None)

    def test_dates_alone_with_no_header(self) -> None:
        assert jobs("Experience\n2018 - 2020")[0][:2] == (None, None)


class TestTotalExperience:
    def test_overlapping_jobs_count_once(self) -> None:
        text = (
            "Experience\n"
            "Developer | Acme | Jan 2020 - Dec 2021\n"
            "Mentor | Club | Jan 2021 - Dec 2022\n"
        )

        assert parse(text).total_experience_years == 3.0

    def test_gaps_are_not_counted(self) -> None:
        text = (
            "Experience\n"
            "Developer | Acme | Jan 2016 - Dec 2016\n"
            "Developer | Globex | Jan 2020 - Dec 2020\n"
        )

        assert parse(text).total_experience_years == 2.0

    def test_current_job_counts_up_to_today(self) -> None:
        assert (
            parse("Experience\nDev | Acme | Jan 2026 - Present").total_experience_years
            == 1.0
        )

    def test_an_end_date_in_the_future_stops_at_today(self) -> None:
        assert (
            parse("Experience\nDev | Acme | Jan 2026 - Dec 2030").total_experience_years
            == 1.0
        )


class TestSections:
    def test_only_the_experience_section_counts_when_there_is_one(self) -> None:
        text = (
            "Experience\nDeveloper | Acme | 2020 - 2021\n"
            "Projects\nHackathon app | 2010 - 2019\n"
            "Volunteer Experience\nTutor | NGO | 2005 - 2009\n"
        )

        assert [job[0] for job in jobs(text)] == ["Developer"]

    @pytest.mark.parametrize(
        "heading",
        ["WORK EXPERIENCE", "Professional Experience:", "— Employment History —"],
    )
    def test_recognizes_heading_styles(self, heading: str) -> None:
        assert (
            len(jobs(f"Projects\nApp 2010 - 2012\n{heading}\nDev | Acme | 2020 - 2021"))
            == 1
        )

    def test_without_headings_degree_lines_are_not_jobs(self) -> None:
        text = (
            "Developer | Acme | 2020 - 2022\n"
            "Bachelor of Science in Physics, Riverside College, 2016 - 2020\n"
        )

        result = parse(text)

        assert [job.title for job in result.experiences] == ["Developer"]
        assert result.education == [
            Education(EducationLevel.BACHELOR, "Physics", "Riverside College")
        ]


class TestEducation:
    @pytest.mark.parametrize(
        ("line", "level"),
        [
            ("PhD in Machine Learning", EducationLevel.DOCTORATE),
            ("Ph.D. Physics", EducationLevel.DOCTORATE),
            ("Doctor of Philosophy", EducationLevel.DOCTORATE),
            ("Master of Science in Data Science", EducationLevel.MASTER),
            ("MSc Computer Science", EducationLevel.MASTER),
            ("MBA, Finance", EducationLevel.MASTER),
            ("MS Software Engineering", EducationLevel.MASTER),
            ("Bachelor's in Economics", EducationLevel.BACHELOR),
            ("B.Sc. Mathematics", EducationLevel.BACHELOR),
            ("BSCS", EducationLevel.BACHELOR),
            ("BS Computer Science", EducationLevel.BACHELOR),
            ("Associate Degree in Nursing", EducationLevel.ASSOCIATE),
            ("FSc Pre-Medical", EducationLevel.HIGH_SCHOOL),
            ("A-Levels", EducationLevel.HIGH_SCHOOL),
            ("Matriculation, Science", EducationLevel.HIGH_SCHOOL),
        ],
    )
    def test_recognizes_degrees(self, line: str, level: EducationLevel) -> None:
        assert parse(f"Education\n{line}").highest_education is level

    def test_highest_level_wins(self) -> None:
        text = "Education\nBS Physics\nMSc Physics\nFSc Pre-Engineering"

        assert parse(text).highest_education is EducationLevel.MASTER

    @pytest.mark.parametrize(
        "text",
        [
            "Skills\nMS Office, Excel",  # not under Education
            "Summary\nCertified Scrum Master",
            "Skills\nIntermediate Python",
            "Summary\nBA in the team's daily standup",
        ],
    )
    def test_ambiguous_words_outside_education_are_not_degrees(self, text: str) -> None:
        assert parse(text).education == []

    def test_institution_on_the_next_line(self) -> None:
        text = "Education\nMaster of Science in Computer Science\nLahore University of Management Sciences"

        assert parse(text).education == [
            Education(
                EducationLevel.MASTER,
                "Computer Science",
                "Lahore University of Management Sciences",
            )
        ]

    @pytest.mark.parametrize(
        ("line", "level", "institution"),
        [
            (
                "MS Computer Science, Lahore University of Management Sciences (LUMS)",
                EducationLevel.MASTER,
                "Lahore University of Management Sciences (LUMS)",
            ),
            (
                "BS Physics, BSAS University",
                EducationLevel.BACHELOR,
                "BSAS University",
            ),
        ],
    )
    def test_degree_letters_inside_the_institution_are_kept(
        self, line: str, level: EducationLevel, institution: str
    ) -> None:
        [education] = parse(f"Education\n{line}").education

        assert education.level is level
        assert education.institution == institution

    def test_missing_field_and_institution_are_none(self) -> None:
        assert parse("Education\nPhD").education == [
            Education(EducationLevel.DOCTORATE, None, None)
        ]

    def test_repeated_entries_are_kept_once(self) -> None:
        text = "Education\nBS Physics, Riverside College\nBS Physics, Riverside College"

        assert len(parse(text).education) == 1
