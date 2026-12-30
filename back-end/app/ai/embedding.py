"""Sentence embeddings: text in, unit-length vectors out."""

from collections.abc import Sequence
from typing import TYPE_CHECKING, Protocol

if TYPE_CHECKING:
    from sentence_transformers import SentenceTransformer

SBERT_MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"
EMBEDDING_BATCH_SIZE = 32


class Embedder(Protocol):
    # Recorded with each score, so scores from different models are told apart.
    version: str

    def embed(self, texts: Sequence[str]) -> list[list[float]]:
        """One unit-length vector per text, in order."""
        ...


class SbertEmbedder:
    """Sentence-BERT (all-MiniLM-L6-v2) on the CPU.

    The model (about 90 MB) is downloaded on first use and cached by Hugging
    Face. It is loaded lazily, so importing this module stays cheap.
    """

    version = "minilm-l6-v2"

    def __init__(self, model_name: str = SBERT_MODEL_NAME) -> None:
        self._model_name = model_name
        self._model: SentenceTransformer | None = None

    def embed(self, texts: Sequence[str]) -> list[list[float]]:
        if not texts:
            return []
        vectors = self._load().encode(
            list(texts),
            batch_size=EMBEDDING_BATCH_SIZE,
            normalize_embeddings=True,
            convert_to_numpy=True,
            show_progress_bar=False,
        )
        return vectors.tolist()

    def _load(self) -> SentenceTransformer:
        if self._model is None:
            # Imported here: torch is only installed with the `ai` group.
            from sentence_transformers import SentenceTransformer

            self._model = SentenceTransformer(self._model_name, device="cpu")
        return self._model
