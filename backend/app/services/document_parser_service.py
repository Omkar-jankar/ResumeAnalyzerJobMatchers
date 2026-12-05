import zipfile
from typing import Any, Dict, List

import docx
from docx.oxml.table import CT_Tbl
from docx.oxml.text.paragraph import CT_P
from docx.table import Table
from docx.text.paragraph import Paragraph
import fitz  # PyMuPDF


class DocumentProcessingError(Exception):
    """Base error for document text extraction failures."""


class CorruptedDocumentError(DocumentProcessingError):
    """Raised when a PDF or DOCX file cannot be opened or parsed."""


class EmptyDocumentError(DocumentProcessingError):
    """Raised when a document contains no readable text and no scanned image indicators."""


def extract_text_from_pdf(file_path: str) -> Dict[str, Any]:
    """
    Extract text page-by-page from a PDF using PyMuPDF.
    Detects scanned/image-only PDFs gracefully without claiming OCR.
    """
    try:
        doc = fitz.open(file_path)
    except Exception as exc:
        raise CorruptedDocumentError(
            "Unable to open PDF file. The document may be corrupted or encrypted."
        ) from exc

    page_texts: List[str] = []
    image_count = 0
    page_count = 0

    try:
        page_count = doc.page_count
        if page_count == 0:
            raise EmptyDocumentError("The uploaded PDF contains zero pages.")

        for page in doc:
            image_count += len(page.get_images(full=True))
            text = (page.get_text("text") or "").strip()
            if text:
                page_texts.append(text)
    except EmptyDocumentError:
        raise
    except Exception as exc:
        raise CorruptedDocumentError(
            "Failed while reading PDF pages. The document may be damaged."
        ) from exc
    finally:
        doc.close()

    combined_text = "\n\n".join(page_texts).strip()
    if not combined_text:
        if image_count > 0:
            return {
                "raw_text": "",
                "page_count": page_count,
                "extraction_status": "Unavailable",
                "extraction_message": (
                    "Text extraction is unavailable because this PDF appears to be "
                    "scanned or image-only (OCR is not enabled). Please upload a "
                    "text-based PDF/DOCX or enter your resume details manually."
                ),
            }
        raise EmptyDocumentError(
            "The uploaded PDF contains no readable text."
        )

    return {
        "raw_text": combined_text,
        "page_count": page_count,
        "extraction_status": "Completed",
        "extraction_message": None,
    }


def extract_text_from_docx(file_path: str) -> Dict[str, Any]:
    """
    Extract paragraphs and tables in reading order from a DOCX file using python-docx.
    """
    try:
        document = docx.Document(file_path)
    except (zipfile.BadZipFile, Exception) as exc:
        raise CorruptedDocumentError(
            "Unable to open DOCX file. The document may be corrupted."
        ) from exc

    blocks: List[str] = []
    try:
        for child in document.element.body.iterchildren():
            if isinstance(child, CT_P):
                paragraph = Paragraph(child, document)
                text = (paragraph.text or "").strip()
                if text:
                    blocks.append(text)
            elif isinstance(child, CT_Tbl):
                table = Table(child, document)
                for row in table.rows:
                    seen_cells = set()
                    row_values: List[str] = []
                    for cell in row.cells:
                        cell_id = id(cell._tc)
                        if cell_id in seen_cells:
                            continue
                        seen_cells.add(cell_id)
                        cell_text = " ".join(
                            p.text.strip() for p in cell.paragraphs if p.text.strip()
                        ).strip()
                        if cell_text:
                            row_values.append(cell_text)
                    if row_values:
                        blocks.append(" | ".join(row_values))
    except Exception as exc:
        raise CorruptedDocumentError(
            "Failed while parsing DOCX content."
        ) from exc

    combined_text = "\n".join(blocks).strip()
    if not combined_text:
        raise EmptyDocumentError(
            "The uploaded DOCX document contains no readable text."
        )

    return {
        "raw_text": combined_text,
        "page_count": 1,
        "extraction_status": "Completed",
        "extraction_message": None,
    }


def extract_text_from_document(file_path: str, file_type: str) -> Dict[str, Any]:
    normalized = (file_type or "").upper()
    if normalized == "PDF":
        return extract_text_from_pdf(file_path)
    if normalized == "DOCX":
        return extract_text_from_docx(file_path)
    raise DocumentProcessingError(f"Unsupported document type: {file_type}")
