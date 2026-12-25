from functools import lru_cache
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from app.analysis.jd_analyzer import analyze_job_description
from app.auth.security import AuthenticatedUser, require_hr_roles
from app.database.audit_models import EvaluationAudit
from app.database.connection import get_db
from app.database.models import Job
from app.rag.hybrid_retriever import HybridResumeRetriever
from app.schemas.job_schema import JobCriteria

router = APIRouter(prefix="/api/v1/jobs", tags=["Job Analysis"])


@lru_cache(maxsize=1)
def get_hybrid_retriever():
    return HybridResumeRetriever()


class AnalyzeJobRequest(BaseModel):
    job_description: str = Field(min_length=20, max_length=30000)


class JobCreateRequest(BaseModel):
    title: str | None = Field(default=None, max_length=255)
    description: str = Field(min_length=20, max_length=30000)
    criteria: JobCriteria | None = None


class JobUpdateRequest(BaseModel):
    title: str | None = Field(default=None, max_length=255)
    status: Literal["active", "paused", "closed"] | None = None
    criteria: JobCriteria | None = None


class JobSearchRequest(BaseModel):
    job_description: str = Field(min_length=20, max_length=30000)
    candidate_ids: list[str] | None = None
    sections: list[str] | None = None
    top_k: int = Field(default=10, ge=1, le=30)


def criteria_to_query(criteria: JobCriteria) -> str:
    required = [skill.name for skill in criteria.required_skills]
    preferred = [skill.name for skill in criteria.preferred_skills]
    return "\n".join(
        [
            f"Job title: {criteria.job_title}",
            f"Role summary: {criteria.role_summary}",
            f"Required skills: {', '.join(required)}",
            f"Preferred skills: {', '.join(preferred)}",
            f"Responsibilities: {', '.join(criteria.responsibilities)}",
            (
                "Tools and technologies: "
                f"{', '.join(criteria.tools_and_technologies)}"
            ),
            f"Education: {', '.join(criteria.education_requirements)}",
            f"Certifications: {', '.join(criteria.certifications)}",
        ]
    )


def _serialize_job(job: Job) -> dict:
    return {
        "id": job.id,
        "title": job.title,
        "description": job.description,
        "criteria": job.criteria,
        "status": job.status,
        "created_by": job.created_by,
        "created_at": job.created_at.isoformat(),
        "updated_at": job.updated_at.isoformat(),
    }


@router.get("")
def list_jobs(
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
    db: Annotated[Session, Depends(get_db)],
):
    _ = current_user
    jobs = db.scalars(select(Job).order_by(Job.created_at.desc())).all()
    return [_serialize_job(job) for job in jobs]


@router.post("")
async def create_job(
    request: JobCreateRequest,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
    db: Annotated[Session, Depends(get_db)],
):
    criteria = request.criteria
    if criteria is None:
        try:
            criteria = await run_in_threadpool(
                analyze_job_description,
                request.description,
            )
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc

    job = Job(
        title=(request.title or criteria.job_title).strip(),
        description=request.description.strip(),
        criteria=criteria.model_dump(),
        status="active",
        created_by=current_user.email,
    )
    db.add(job)
    db.add(
        EvaluationAudit(
            actor_id=current_user.email,
            action="job_created",
            feedback=f"Created job '{job.title}'.",
            details={"job_id": job.id},
        )
    )
    db.commit()
    db.refresh(job)
    return _serialize_job(job)


@router.get("/{job_id}")
def get_job(
    job_id: str,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
    db: Annotated[Session, Depends(get_db)],
):
    _ = current_user
    job = db.get(Job, job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    return _serialize_job(job)


@router.patch("/{job_id}")
def update_job(
    job_id: str,
    request: JobUpdateRequest,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
    db: Annotated[Session, Depends(get_db)],
):
    job = db.get(Job, job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")

    if request.title is not None:
        job.title = request.title.strip()
    if request.status is not None:
        job.status = request.status
    if request.criteria is not None:
        job.criteria = request.criteria.model_dump()

    db.add(
        EvaluationAudit(
            actor_id=current_user.email,
            action="job_updated",
            feedback=f"Updated job '{job.title}'.",
            details={"job_id": job.id, "status": job.status},
        )
    )
    db.commit()
    db.refresh(job)
    return _serialize_job(job)


@router.post("/analyze")
async def analyze_job(
    request: AnalyzeJobRequest,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
):
    _ = current_user
    try:
        criteria = await run_in_threadpool(
            analyze_job_description,
            request.job_description,
        )
        return {
            "status": "success",
            "criteria": criteria.model_dump(),
        }
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Job description analysis failed. Check backend logs.",
        ) from exc


@router.post("/search")
async def search_candidates(
    request: JobSearchRequest,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
):
    _ = current_user
    try:
        criteria = await run_in_threadpool(
            analyze_job_description,
            request.job_description,
        )
        query = criteria_to_query(criteria)
        retriever = get_hybrid_retriever()
        candidates = await run_in_threadpool(
            lambda: retriever.search(
                query=query,
                candidate_ids=request.candidate_ids,
                sections=request.sections,
                rerank_limit=30,
            )
        )
        return {
            "status": "success",
            "job_criteria": criteria.model_dump(),
            "candidate_count": len(candidates),
            "candidates": candidates[: request.top_k],
            "ranking_note": (
                "Candidates are ordered by retrieved evidence relevance. "
                "These scores are not hiring probabilities or final "
                "selection recommendations. HR review is required."
            ),
        }
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Candidate search failed. Check backend logs.",
        ) from exc
