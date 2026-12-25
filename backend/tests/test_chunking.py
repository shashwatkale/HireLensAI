from app.ingestion.chunking import detect_section, section_aware_chunking


def test_detect_skills_section():
    assert detect_section("Technical Skills") == "skills"


def test_detect_projects_section():
    assert detect_section("Projects") == "projects"


def test_section_aware_chunking():
    pages = [
        {
            "page_number": 1,
            "text": """
                PROFESSIONAL SUMMARY
                Python developer with AI experience.

                TECHNICAL SKILLS
                Python, LangChain, RAG.

                PROJECTS
                Developed a RAG chatbot.
            """,
        }
    ]

    chunks = section_aware_chunking(pages)
    assert len(chunks) > 0
    sections = {chunk["section"] for chunk in chunks}
    assert "skills" in sections
    assert "projects" in sections
