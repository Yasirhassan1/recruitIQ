from typing import Protocol


class StorageError(Exception):
    """File storage could not complete an operation (network, auth or missing file)."""


class FileStorage(Protocol):
    """Where uploaded files live. Paths are relative to one private bucket."""

    def upload(self, path: str, data: bytes, content_type: str) -> None: ...

    def create_download_url(self, path: str, file_name: str, expires_in: int) -> str:
        """A link that serves the file as an attachment named `file_name`,
        to anyone holding it, for `expires_in` seconds."""
        ...

    def delete(self, path: str) -> None: ...
