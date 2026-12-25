from langchain_text_splitters import RecursiveCharacterTextSplitter

SECTION_PATTERNS = {
    "professional_summary": [
        "summary",
        "professional summary",
        "profile",
        "career objective",
    ],
    "skills": [
        "technical skills",
        "skills",
        "core competencies",
        "technologies",
    ],
    "work_experience": [
        "work experience",
        "professional experience",
        "employment history",
        "experience",
    ],
    "projects": [
        "projects",
        "personal projects",
        "academic projects",
    ],
    "education": [
        "education",
        "academic background",
    ],
    "certifications": [
        "certifications",
        "certificates",
        "courses",
    ],
}


def detect_section(text: str) -> str:
    normalized = text.lower().strip()
    for section, headings in SECTION_PATTERNS.items():
        for heading in headings:
            if normalized.startswith(heading):
                return section
    return "general"


def _flush_section(
    splitter: RecursiveCharacterTextSplitter,
    section_text: list[str],
    section: str,
    page_number: int | None,
    chunks: list[dict],
) -> None:
    if not section_text:
        return
    content = "\n".join(section_text).strip()
    if not content:
        return
    for piece in splitter.split_text(content):
        chunks.append(
            {
                "text": piece,
                "section": section,
                "page_number": page_number,
            }
        )


def section_aware_chunking(pages: list[dict]) -> list[dict]:
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=500,
        chunk_overlap=80,
        separators=["\n\n", "\n", ". ", " ", ""],
    )
    chunks = []

    for page in pages:
        lines = page["text"].splitlines()
        current_section = "general"
        section_text: list[str] = []

        for line in lines:
            clean_line = line.strip()
            if not clean_line:
                continue

            detected = detect_section(clean_line)
            if detected != "general":
                _flush_section(
                    splitter,
                    section_text,
                    current_section,
                    page["page_number"],
                    chunks,
                )
                section_text.clear()
                current_section = detected

            section_text.append(clean_line)

        _flush_section(
            splitter,
            section_text,
            current_section,
            page["page_number"],
            chunks,
        )

    return chunks
