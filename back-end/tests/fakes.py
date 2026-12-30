import hashlib
import math
from collections.abc import Sequence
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


class HashingEmbedder:
    """An Embedder for tests: a hashed bag of words, so texts sharing words are
    close, with no model to download. Records every batch it embeds."""

    version = "hashing-test"
    dimensions = 64

    def __init__(self) -> None:
        self.batches: list[list[str]] = []

    def embed(self, texts: Sequence[str]) -> list[list[float]]:
        self.batches.append(list(texts))
        return [self._vector(text) for text in texts]

    def _vector(self, text: str) -> list[float]:
        vector = [0.0] * self.dimensions
        for word in text.casefold().split():
            digest = hashlib.sha256(word.strip(".,;:").encode()).digest()
            vector[digest[0] % self.dimensions] += 1.0
        norm = math.sqrt(sum(value * value for value in vector))
        return [value / norm for value in vector] if norm else vector
