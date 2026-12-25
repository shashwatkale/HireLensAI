from datetime import UTC, datetime, timedelta
from uuid import uuid4

from app.config import settings
from app.database.audit_models import EvaluationAudit
from app.database.connection import SessionLocal
from app.database.models import Candidate
from app.extraction.resume_extractor import extract_candidate_profile
from app.ingestion.chunking import section_aware_chunking
from app.ingestion.document_parser import parse_resume
from app.rag.vector_store import ResumeVectorStore


def process_resume(
    file_path: str,
    original_filename: str,
    file_hash: str | None = None,
    actor_id: str = "system",
):
    candidate_id = str(uuid4())

    # Step 1: Parse resume.
    pages = parse_resume(file_path)
    if not pages:
        raise ValueError(
            "No readable text found in resume. OCR may be required."
        )

    resume_text = "\n\n".join(page["text"] for page in pages)

    # Step 2: Extract structured profile (no contact details exposed).
    profile = extract_candidate_profile(
        resume_text=resume_text,
        candidate_id=candidate_id,
        filename=original_filename,
    )

    # Step 3: Create evidence chunks.
    chunks = section_aware_chunking(pages)
    if not chunks:
        raise ValueError("No resume chunks generated.")

    # Step 4: Store profile in PostgreSQL.
    retention_date = datetime.now(UTC) + timedelta(
        days=settings.resume_retention_days
    )
    db = SessionLocal()
    try:
        candidate = Candidate(
            id=candidate_id,
            filename=original_filename,
            file_hash=file_hash,
            stored_path=file_path,
            full_name=profile.full_name,
            headline=profile.headline,
            profile=profile.model_dump(mode="json"),
            processing_status="completed",
            retention_expires_at=retention_date,
        )
        db.add(candidate)
        db.add(
            EvaluationAudit(
                candidate_id=candidate_id,
                actor_id=actor_id,
                action="resume_ingested",
                feedback="Resume parsed and structured profile extracted.",
                details={"filename": original_filename},
            )
        )
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()

    # Step 5: Store chunks in Qdrant.
    try:
        vector_store = ResumeVectorStore()
        stored_chunks = vector_store.add_chunks(
            candidate_id=candidate_id,
            filename=original_filename,
            chunks=chunks,
        )
    except Exception:
        db = SessionLocal()
        try:
            existing = db.get(Candidate, candidate_id)
            if existing:
                existing.processing_status = "indexing_failed"
                db.commit()
        finally:
            db.close()
        raise

    return {
        "candidate_id": candidate_id,
        "filename": original_filename,
        "full_name": profile.full_name,
        "headline": profile.headline,
        "skills": profile.skills,
        "experience_years": profile.experience_years,
        "projects_count": len(profile.projects),
        "chunks_created": len(chunks),
        "chunks_indexed": stored_chunks,
        "status": "completed",
    }
