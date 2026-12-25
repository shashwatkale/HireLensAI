from pathlib import Path

import pymupdf
from docx import Document

SUPPORTED_EXTENSIONS = {".pdf", ".docx"}


def parse_pdf(file_path: str) -> list[dict]:
    pages = []
    pdf = pymupdf.open(file_path)
    try:
        for index, page in enumerate(pdf):
            text = page.get_text("text").strip()
            if text:
                pages.append({"page_number": index + 1, "text": text})
    finally:
        pdf.close()
    return pages


def parse_docx(file_path: str) -> list[dict]:
    document = Document(file_path)
    paragraphs = [
        paragraph.text.strip()
        for paragraph in document.paragraphs
        if paragraph.text.strip()
    ]

    # Extract table content as well.
    for table in document.tables:
        for row in table.rows:
            row_text = " | ".join(cell.text.strip() for cell in row.cells)
            if row_text.strip():
                paragraphs.append(row_text)

    text = "\n".join(paragraphs)
    if not text.strip():
        return []

    return [{"page_number": None, "text": text}]


def parse_resume(file_path: str) -> list[dict]:
    extension = Path(file_path).suffix.lower()
    if extension not in SUPPORTED_EXTENSIONS:
        raise ValueError(f"Unsupported file format: {extension}")

    if extension == ".pdf":
        return parse_pdf(file_path)
    if extension == ".docx":
        return parse_docx(file_path)

    return []
