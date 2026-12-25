import hashlib
from pathlib import Path
from typing import Annotated
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy import select
from starlette.concurrency import run_in_threadpool

from app.api.job_routes import get_hybrid_retriever
from app.auth.security import AuthenticatedUser, require_hr_roles
from app.config import settings
from app.database.connection import SessionLocal
from app.database.models import Candidate
from app.ingestion.ingestion_service import process_resume

router = APIRouter(
    prefix="/api/v1/resumes",
    tags=["Resume Management"],
)

ALLOWED_EXTENSIONS = {".pdf", ".docx"}


def _has_valid_magic_bytes(extension: str, content: bytes) -> bool:
    if extension == ".pdf":
        return content.startswith(b"%PDF")
    if extension == ".docx":
        return content.startswith((b"PK\x03\x04", b"PK\x05\x06"))
    return False


@router.post("/upload")
async def upload_resumes(
    files: Annotated[list[UploadFile], File(...)],
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
):
    if not files:
        raise HTTPException(
            status_code=400,
            detail="Please upload at least one resume.",
        )

    if len(files) > 15:
        raise HTTPException(
            status_code=400,
            detail="Maximum 15 resumes allowed per request.",
        )

    upload_dir = Path(settings.upload_dir)
    upload_dir.mkdir(parents=True, exist_ok=True)
    results = []

    for file in files:
        original_filename = Path(file.filename or "resume").name
        extension = Path(original_filename).suffix.lower()

        if extension not in ALLOWED_EXTENSIONS:
            results.append(
                {
                    "filename": original_filename,
                    "status": "failed",
                    "error": "Only PDF and DOCX are supported.",
                }
            )
            continue

        content = await file.read()
        max_bytes = settings.max_upload_size_mb * 1024 * 1024

        if not content:
            results.append(
                {
                    "filename": original_filename,
                    "status": "failed",
                    "error": "Empty file.",
                }
            )
            continue

        if len(content) > max_bytes:
            results.append(
                {
                    "filename": original_filename,
                    "status": "failed",
                    "error": "File exceeds maximum size.",
                }
            )
            continue

        if not _has_valid_magic_bytes(extension, content):
            results.append(
                {
                    "filename": original_filename,
                    "status": "failed",
                    "error": "Invalid file signature for the selected format.",
                }
            )
            continue

        file_hash = hashlib.sha256(content).hexdigest()
        with SessionLocal() as db:
            duplicate = db.scalars(
                select(Candidate).where(Candidate.file_hash == file_hash)
            ).first()
            if duplicate:
                results.append(
                    {
                        "candidate_id": duplicate.id,
                        "filename": original_filename,
                        "status": "duplicate",
                        "error": (
                            f"Duplicate resume already ingested as "
                            f"{duplicate.filename}."
                        ),
                    }
                )
                await file.close()
                continue

        stored_name = f"{uuid4()}{extension}"
        file_path = upload_dir / stored_name

        try:
            file_path.write_bytes(content)
            result = await run_in_threadpool(
                process_resume,
                str(file_path),
                original_filename,
                file_hash,
                current_user.email,
            )
            get_hybrid_retriever.cache_clear()
            results.append(result)
        except Exception as exc:  # noqa: BLE001 - report per-file failure in batch response
            if file_path.exists():
                file_path.unlink(missing_ok=True)
            results.append(
                {
                    "filename": original_filename,
                    "status": "failed",
                    "error": str(exc),
                }
            )
        finally:
            await file.close()

    return {
        "total_uploaded": len(files),
        "successful": sum(
            1 for r in results if r.get("status") == "completed"
        ),
        "failed": sum(
            1 for r in results if r.get("status") != "completed"
        ),
        "results": results,
    }
