"""Detect a resume's format from its bytes and extract its plain text.

Uploads are untrusted: the format comes from the content, never the declared
type or file name, and both parsers are bounded against oversized documents.
"""

import io
import re
import zipfile
from xml.etree import ElementTree

from pypdf import PdfReader

from app.models.resume import ResumeFormat

MAX_PDF_PAGES = 20
MAX_DOCX_XML_BYTES = 10 * 1024 * 1024
MIN_TEXT_CHARACTERS = 50

_PDF_SIGNATURE = b"%PDF-"
_ZIP_SIGNATURE = b"PK\x03\x04"
_DOCX_BODY = "word/document.xml"
_W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
_INLINE_BREAKS = {f"{_W}tab": "\t", f"{_W}br": "\n", f"{_W}cr": "\n"}


class UnsupportedFormatError(Exception):
    """The file is not a PDF or DOCX document."""


class UnreadableResumeError(Exception):
    """The document is damaged, too large, or has no extractable text."""


def detect_format(data: bytes) -> ResumeFormat:
    if data.startswith(_PDF_SIGNATURE):
        return ResumeFormat.PDF
    if data.startswith(_ZIP_SIGNATURE) and _is_docx(data):
        return ResumeFormat.DOCX
    raise UnsupportedFormatError


def extract_text(data: bytes, file_format: ResumeFormat) -> str:
    raw = _pdf_text(data) if file_format is ResumeFormat.PDF else _docx_text(data)
    text = _normalize(raw)
    if len(re.sub(r"\s", "", text)) < MIN_TEXT_CHARACTERS:
        raise UnreadableResumeError("no text")
    return text


def _is_docx(data: bytes) -> bool:
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            return _DOCX_BODY in archive.namelist()
    except zipfile.BadZipFile:
        return False


def _pdf_text(data: bytes) -> str:
    try:
        reader = PdfReader(io.BytesIO(data))
        if reader.is_encrypted:
            raise UnreadableResumeError("encrypted")
        if len(reader.pages) > MAX_PDF_PAGES:
            raise UnreadableResumeError("too many pages")
        return "\n\n".join(page.extract_text() or "" for page in reader.pages)
    except UnreadableResumeError:
        raise
    except Exception as exc:  # Malformed PDFs raise many unrelated error types.
        raise UnreadableResumeError("damaged pdf") from exc


def _docx_text(data: bytes) -> str:
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            # Checked before reading: a small archive can inflate enormously.
            if archive.getinfo(_DOCX_BODY).file_size > MAX_DOCX_XML_BYTES:
                raise UnreadableResumeError("document too large")
            xml = archive.read(_DOCX_BODY)
    except (zipfile.BadZipFile, KeyError) as exc:
        raise UnreadableResumeError("damaged docx") from exc
    # Word never writes a DTD; refusing one rules out entity-expansion attacks.
    if b"<!DOCTYPE" in xml:
        raise UnreadableResumeError("unexpected doctype")

    parts: list[str] = []
    try:
        for event, element in ElementTree.iterparse(
            io.BytesIO(xml), events=("start", "end")
        ):
            if event == "start":
                parts.append(_INLINE_BREAKS.get(element.tag, ""))
            elif element.tag == f"{_W}t":
                parts.append(element.text or "")
            elif element.tag == f"{_W}p":
                parts.append("\n")
    except ElementTree.ParseError as exc:
        raise UnreadableResumeError("damaged docx") from exc
    return "".join(parts)


def _normalize(text: str) -> str:
    # PostgreSQL text columns reject NUL characters.
    text = text.replace("\x00", "")
    lines = [re.sub(r"[ \t\f\v]+", " ", line).strip() for line in text.splitlines()]
    return re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip()
