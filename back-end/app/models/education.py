import enum


class EducationLevel(enum.StrEnum):
    """Degree levels, lowest first. Compare them with `rank`, not by value."""

    HIGH_SCHOOL = "high_school"
    ASSOCIATE = "associate"
    BACHELOR = "bachelor"
    MASTER = "master"
    DOCTORATE = "doctorate"

    @property
    def rank(self) -> int:
        return _RANKS[self]


_RANKS = {level: index for index, level in enumerate(EducationLevel)}
