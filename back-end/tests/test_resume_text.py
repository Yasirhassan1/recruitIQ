import io
import zipfile

import pytest
from pypdf import PdfReader, PdfWriter

from app.models.resume import ResumeFormat
from app.services.resume_text import (
    MAX_DOCX_XML_BYTES,
    MAX_PDF_PAGES,
    UnreadableResumeError,
    UnsupportedFormatError,
    detect_format,
    extract_text,
)
from tests.documents import RESUME_TEXT, docx_from_body, make_docx, make_pdf

FILLER = "Experienced engineer building accessible React applications"


class TestDetectFormat:
    def test_detects_pdf_and_docx_from_content(self) -> None:
        assert detect_format(make_pdf()) is ResumeFormat.PDF
        assert detect_format(make_docx()) is ResumeFormat.DOCX

    @pytest.mark.parametrize(
        "data",
        [
            b"plain text pretending to be a resume",
            b"\x89PNG\r\n\x1a\n",
            b"PK\x03\x04 not really a zip",
            b"\xd0\xcf\x11\xe0 legacy .doc",
        ],
        ids=["text", "png", "broken-zip", "legacy-doc"],
    )
    def test_rejects_other_content(self, data: bytes) -> None:
        with pytest.raises(UnsupportedFormatError):
            detect_format(data)

    def test_rejects_a_zip_that_is_not_a_word_document(self) -> None:
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, "w") as archive:
            archive.writestr("xl/workbook.xml", "<workbook/>")

        with pytest.raises(UnsupportedFormatError):
            detect_format(buffer.getvalue())


class TestExtractPdf:
    def test_extracts_every_page_in_order(self) -> None:
        data = make_pdf(RESUME_TEXT, "Education\nBS Computer Science, 2027")

        text = extract_text(data, ResumeFormat.PDF)

        assert text.startswith("Cara Khan\nFrontend Engineer")
        assert text.endswith("Education\nBS Computer Science, 2027")
        assert text.index("Skills") < text.index("Education")

    def test_a_pdf_without_text_is_unreadable(self) -> None:
        with pytest.raises(UnreadableResumeError):
            extract_text(make_pdf(""), ResumeFormat.PDF)

    def test_too_little_text_is_unreadable(self) -> None:
        with pytest.raises(UnreadableResumeError):
            extract_text(make_pdf("Page 1 of 1"), ResumeFormat.PDF)

    def test_allows_the_page_limit(self) -> None:
        data = make_pdf(*[FILLER] * MAX_PDF_PAGES)

        assert extract_text(data, ResumeFormat.PDF).count(FILLER) == MAX_PDF_PAGES

    def test_rejects_more_pages_than_the_limit(self) -> None:
        with pytest.raises(UnreadableResumeError):
            extract_text(make_pdf(*[FILLER] * (MAX_PDF_PAGES + 1)), ResumeFormat.PDF)

    def test_rejects_encrypted_pdfs(self) -> None:
        writer = PdfWriter(clone_from=PdfReader(io.BytesIO(make_pdf())))
        writer.encrypt("secret", algorithm="RC4-128")
        buffer = io.BytesIO()
        writer.write(buffer)

        with pytest.raises(UnreadableResumeError):
            extract_text(buffer.getvalue(), ResumeFormat.PDF)

    def test_rejects_damaged_pdfs(self) -> None:
        with pytest.raises(UnreadableResumeError):
            extract_text(b"%PDF-1.4\n garbage without objects", ResumeFormat.PDF)


class TestExtractDocx:
    def test_extracts_paragraphs_as_lines(self) -> None:
        assert extract_text(make_docx(), ResumeFormat.DOCX) == RESUME_TEXT

    def test_keeps_tabs_and_line_breaks_and_joins_runs(self) -> None:
        body = (
            "<w:p><w:r><w:t>Skills:</w:t></w:r><w:r><w:tab/><w:t>React</w:t></w:r>"
            "<w:r><w:t>, Type</w:t></w:r><w:r><w:t>Script</w:t></w:r></w:p>"
            f"<w:p><w:r><w:t>{FILLER}</w:t><w:br/><w:t>Second line</w:t></w:r></w:p>"
        )

        text = extract_text(docx_from_body(body), ResumeFormat.DOCX)

        assert text == f"Skills: React, TypeScript\n{FILLER}\nSecond line"

    def test_reads_text_inside_tables(self) -> None:
        body = (
            "<w:tbl><w:tr><w:tc><w:p><w:r><w:t>"
            f"{FILLER}</w:t></w:r></w:p></w:tc></w:tr></w:tbl>"
        )

        assert extract_text(docx_from_body(body), ResumeFormat.DOCX) == FILLER

    def test_rejects_a_document_type_declaration(self) -> None:
        prolog = '<!DOCTYPE w:document [<!ENTITY x "boom">]>'
        data = docx_from_body(
            f"<w:p><w:r><w:t>{FILLER}</w:t></w:r></w:p>", prolog=prolog
        )

        with pytest.raises(UnreadableResumeError):
            extract_text(data, ResumeFormat.DOCX)

    def test_rejects_an_oversized_document_before_reading_it(self) -> None:
        # Compresses to a few kilobytes; inflating it would take over 10 MB.
        filler = "<w:p/>" * (MAX_DOCX_XML_BYTES // 6 + 1)
        data = docx_from_body(f"<w:p><w:r><w:t>{FILLER}</w:t></w:r></w:p>{filler}")
        assert len(data) < 1024 * 1024

        with pytest.raises(UnreadableResumeError):
            extract_text(data, ResumeFormat.DOCX)

    def test_rejects_malformed_xml(self) -> None:
        with pytest.raises(UnreadableResumeError):
            extract_text(docx_from_body("<w:p><w:r>"), ResumeFormat.DOCX)


class TestNormalization:
    def test_collapses_whitespace_and_blank_lines(self) -> None:
        data = make_docx(f"  {FILLER}   with   gaps  ", "", "", "", "Last line here")

        assert extract_text(data, ResumeFormat.DOCX) == (
            f"{FILLER} with gaps\n\nLast line here"
        )

    def test_nul_characters_from_pdfs_are_dropped(self) -> None:
        data = make_pdf(f"{FILLER}\x00 done")

        assert "\x00" not in extract_text(data, ResumeFormat.PDF)
