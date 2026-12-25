from urllib.parse import quote

from app.storage import StorageError

FAKE_STORAGE_URL = "https://storage.test"


class InMemoryStorage:
    """A FileStorage for tests. Set a `fail_*` flag to simulate an outage."""

    def __init__(self) -> None:
        self.files: dict[str, bytes] = {}
        self.content_types: dict[str, str] = {}
        self.fail_upload = False
        self.fail_download_url = False
        self.fail_delete = False

    def upload(self, path: str, data: bytes, content_type: str) -> None:
        if self.fail_upload:
            raise StorageError("upload failed")
        if path in self.files:
            raise StorageError("already exists")
        self.files[path] = data
        self.content_types[path] = content_type

    def create_download_url(self, path: str, file_name: str, expires_in: int) -> str:
        if self.fail_download_url or path not in self.files:
            raise StorageError("signing failed")
        return (
            f"{FAKE_STORAGE_URL}/{path}?expires_in={expires_in}"
            f"&download={quote(file_name, safe='')}"
        )

    def delete(self, path: str) -> None:
        if self.fail_delete:
            raise StorageError("delete failed")
        self.files.pop(path, None)
