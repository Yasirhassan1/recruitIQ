"""A dictionary of skills and the other names they go by.

The parser finds these in resume text; the scorer uses `canonical_skill` so a
job asking for "ReactJS" matches a resume that says "React".
"""

import re
from dataclasses import dataclass
from functools import cache


@dataclass(frozen=True, slots=True)
class Skill:
    name: str
    aliases: tuple[str, ...] = ()
    # Short names that are also ordinary words ("Go") only count written exactly.
    exact_aliases: tuple[str, ...] = ()


SKILLS: tuple[Skill, ...] = (
    # Languages
    Skill("Python"),
    Skill("Java"),
    Skill("JavaScript", ("ECMAScript", "ES6"), exact_aliases=("JS",)),
    Skill("TypeScript", exact_aliases=("TS",)),
    Skill("C++", ("CPP",)),
    Skill("C#", ("CSharp", "C Sharp")),
    Skill("Go", ("Golang",), exact_aliases=("Go",)),
    Skill("Rust", exact_aliases=("Rust",)),
    Skill("Ruby"),
    Skill("PHP"),
    Skill("Kotlin"),
    Skill("Swift", exact_aliases=("Swift",)),
    Skill("Dart"),
    Skill("Scala"),
    Skill("MATLAB"),
    Skill("Bash", ("Shell Scripting",)),
    Skill("PowerShell"),
    Skill("SQL"),
    Skill("HTML", ("HTML5",)),
    Skill("CSS", ("CSS3",)),
    Skill("Sass", ("SCSS",)),
    # Front end
    Skill("React", ("ReactJS", "React.js")),
    Skill("React Native"),
    Skill("Next.js", ("NextJS",)),
    Skill("Vue.js", ("Vue", "VueJS")),
    Skill("Nuxt.js", ("Nuxt",)),
    Skill("Angular", ("AngularJS",)),
    Skill("Svelte"),
    Skill("Redux"),
    Skill("TanStack Query", ("React Query",)),
    Skill("Tailwind CSS", ("Tailwind", "TailwindCSS")),
    Skill("Bootstrap"),
    Skill("Material UI", ("MUI", "Material-UI")),
    Skill("jQuery"),
    Skill("Webpack"),
    Skill("Vite"),
    Skill("Flutter"),
    # Back end
    Skill("Node.js", ("NodeJS",), exact_aliases=("Node",)),
    Skill("Express.js", ("ExpressJS",), exact_aliases=("Express",)),
    Skill("NestJS", ("Nest.js",)),
    Skill("Django"),
    Skill("Flask"),
    Skill("FastAPI"),
    Skill("Spring Boot", ("SpringBoot", "Spring Framework")),
    Skill("ASP.NET", ("ASP.NET Core", ".NET", "dotnet", ".NET Core")),
    Skill("Laravel"),
    Skill("Ruby on Rails", ("Rails",)),
    Skill("GraphQL"),
    Skill("REST APIs", ("REST", "RESTful", "REST API", "RESTful APIs")),
    Skill("gRPC"),
    Skill("Microservices"),
    Skill("SQLAlchemy"),
    Skill("Pydantic"),
    # Data stores
    Skill("PostgreSQL", ("Postgres",)),
    Skill("MySQL"),
    Skill("SQLite"),
    Skill("Microsoft SQL Server", ("SQL Server", "MSSQL")),
    Skill("Oracle Database", ("Oracle",)),
    Skill("MongoDB", ("Mongo",)),
    Skill("Redis"),
    Skill("Elasticsearch"),
    Skill("Cassandra"),
    Skill("DynamoDB"),
    Skill("Firebase"),
    Skill("Supabase"),
    # Cloud and DevOps
    Skill("AWS", ("Amazon Web Services",)),
    Skill("Azure", ("Microsoft Azure",)),
    Skill("Google Cloud", ("GCP", "Google Cloud Platform")),
    Skill("Docker"),
    Skill("Kubernetes", ("K8s",)),
    Skill("Terraform"),
    Skill("Ansible"),
    Skill("Jenkins"),
    Skill("GitHub Actions"),
    Skill("GitLab CI", ("GitLab CI/CD",)),
    Skill("CI/CD", ("Continuous Integration",)),
    Skill("Linux"),
    Skill("Nginx"),
    Skill("Git"),
    # Data and AI
    Skill("Machine Learning", ("ML",)),
    Skill("Deep Learning"),
    Skill("Natural Language Processing", ("NLP",)),
    Skill("Computer Vision"),
    Skill("PyTorch"),
    Skill("TensorFlow"),
    Skill("Keras"),
    Skill("scikit-learn", ("sklearn", "scikit learn")),
    Skill("Hugging Face Transformers", ("Hugging Face", "HuggingFace")),
    Skill("Pandas"),
    Skill("NumPy"),
    Skill("Matplotlib"),
    Skill("Apache Spark", ("PySpark",), exact_aliases=("Spark",)),
    Skill("Hadoop"),
    Skill("Airflow", ("Apache Airflow",)),
    Skill("Power BI", ("PowerBI",)),
    Skill("Tableau"),
    Skill("Excel", ("Microsoft Excel", "MS Excel"), exact_aliases=("Excel",)),
    Skill("Data Analysis"),
    Skill("Statistics"),
    Skill("Large Language Models", ("LLM", "LLMs")),
    # Testing
    Skill("Jest"),
    Skill("Vitest"),
    Skill("Cypress"),
    Skill("Playwright"),
    Skill("Selenium"),
    Skill("pytest"),
    Skill("JUnit"),
    Skill("Unit Testing"),
    # Mobile
    Skill("Android"),
    Skill("iOS"),
    # Design and product
    Skill("Figma"),
    Skill("Adobe XD"),
    Skill("Photoshop", ("Adobe Photoshop",)),
    Skill("UI/UX Design", ("UI/UX", "UX Design", "UI Design")),
    Skill("Agile"),
    Skill("Scrum"),
    Skill("Jira"),
    Skill("Project Management"),
    # Security and networking
    Skill("Cybersecurity", ("Cyber Security", "Information Security")),
    Skill("Networking", ("Computer Networks",)),
    Skill("OAuth"),
    Skill("JWT", ("JSON Web Tokens",)),
    # Professional
    Skill("Communication", ("Communication Skills",)),
    Skill("Leadership"),
    Skill("Teamwork"),
    Skill("Problem Solving", ("Problem-Solving",)),
    Skill("Technical Writing"),
    Skill("SEO", ("Search Engine Optimization",)),
    Skill("Digital Marketing"),
    Skill("Accounting"),
    Skill("Sales"),
    Skill("Customer Service"),
)

# Skill names may start or end with symbols ("C++", ".NET"), so \b won't do:
# a match must not touch a letter, digit or one of these symbols.
_BEFORE = r"(?<![\w+#.\-/&])"
_AFTER = r"(?![\w+#\-/&])"


def normalize_name(name: str) -> str:
    return " ".join(name.casefold().split())


@cache
def _canonical_names() -> dict[str, str]:
    names: dict[str, str] = {}
    for skill in SKILLS:
        for alias in (skill.name, *skill.aliases, *skill.exact_aliases):
            names[normalize_name(alias)] = skill.name
    return names


def canonical_skill(name: str) -> str | None:
    """The dictionary name for `name` or one of its aliases; None if unknown."""
    return _canonical_names().get(normalize_name(name))


def _alias_pattern(alias: str) -> str:
    words = (re.escape(word) for word in alias.split())
    return _BEFORE + r"\s+".join(words) + _AFTER


@cache
def _skill_patterns() -> tuple[tuple[str, re.Pattern[str]], ...]:
    patterns: list[tuple[str, re.Pattern[str]]] = []
    for skill in SKILLS:
        loose = {skill.name, *skill.aliases} - set(skill.exact_aliases)
        if loose:
            # Longest first: the regex takes the first alternative that matches.
            alternatives = sorted(loose, key=len, reverse=True)
            joined = "|".join(_alias_pattern(alias) for alias in alternatives)
            patterns.append((skill.name, re.compile(joined, re.IGNORECASE)))
        if skill.exact_aliases:
            joined = "|".join(_alias_pattern(alias) for alias in skill.exact_aliases)
            patterns.append((skill.name, re.compile(joined)))
    return tuple(patterns)


def find_skills(text: str) -> list[str]:
    """Every dictionary skill mentioned in `text`, in dictionary order.

    Longer mentions win: "React Native" is one skill, not also "React".
    """
    matches = sorted(
        (
            (match.start(), match.end(), name)
            for name, pattern in _skill_patterns()
            for match in pattern.finditer(text)
        ),
        key=lambda m: (m[0] - m[1], m[0]),
    )
    taken: list[tuple[int, int]] = []
    found: set[str] = set()
    for start, end, name in matches:
        if all(end <= s or start >= e for s, e in taken):
            taken.append((start, end))
            found.add(name)
    return [skill.name for skill in SKILLS if skill.name in found]


def mentions(text: str, phrase: str) -> bool:
    """Whether `text` contains `phrase` as a whole term, ignoring case."""
    words = phrase.split()
    if not words:
        return False
    return re.search(_alias_pattern(" ".join(words)), text, re.IGNORECASE) is not None
