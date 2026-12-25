from typing import Annotated

from fastapi import Query
from pydantic import AfterValidator, BaseModel, StringConstraints

DEFAULT_PAGE_SIZE = 20
SEARCH_MAX_LENGTH = 100
MAX_PAGE_SIZE = 100


class PageParams(BaseModel):
    page: int
    page_size: int

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size


def get_page_params(
    page: Annotated[int, Query(ge=1, description="1-based page number")] = 1,
    page_size: Annotated[
        int, Query(ge=1, le=MAX_PAGE_SIZE, description="Items per page")
    ] = DEFAULT_PAGE_SIZE,
) -> PageParams:
    return PageParams(page=page, page_size=page_size)


class Page[T](BaseModel):
    """Every paginated endpoint responds with this envelope."""

    items: list[T]
    total: int
    page: int
    page_size: int


def blank_to_none(value: str | None) -> str | None:
    return value or None


# A free-text search filter: trimmed, bounded, and absent when blank.
SearchText = Annotated[
    str | None,
    StringConstraints(strip_whitespace=True, max_length=SEARCH_MAX_LENGTH),
    AfterValidator(blank_to_none),
]
