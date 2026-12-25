import logging
from typing import Annotated
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request
from langgraph.types import Command
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from app.auth.security import AuthenticatedUser, require_hr_roles
from app.database.connection import get_db
from app.database.models import (
    CandidateEvaluationRecord,
    Job,
    RecruitmentRun,
)

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/v1/workflows",
    tags=["Recruitment Workflow"],
)


class WorkflowStartRequest(BaseModel):
    job_id: str | None = None
    job_description: str = Field(min_length=20, max_length=30000)
    candidate_ids: list[str] | None = None
    top_k: int = Field(default=10, ge=1, le=30)


class WorkflowResumeRequest(BaseModel):
    resume: dict


def get_interrupts(result: dict) -> list[dict]:
    interrupts = []
    for item in result.get("__interrupt__", []):
        value = getattr(item, "value", item)
        interrupts.append({"value": value})
    return interrupts


def build_response(thread_id: str, result: dict) -> dict:
    interrupts = get_interrupts(result)
    if interrupts:
        return {
            "thread_id": thread_id,
            "status": "paused",
            "interrupts": interrupts,
        }

    return {
        "thread_id": thread_id,
        "status": result.get("workflow_status", "in_progress"),
        "report": result.get("final_report"),
        "evaluations": result.get("evaluations"),
        "validation_errors": result.get("validation_errors", []),
        "shortlisted_contacts": result.get("shortlisted_contacts", []),
    }


def _persist_evaluations(
    db: Session,
    thread_id: str,
    job_id: str | None,
    evaluations: list[dict] | None,
):
    if not evaluations:
        return
    for item in evaluations:
        candidate_id = item.get("candidate_id")
        if not candidate_id:
            continue
        existing = db.scalars(
            select(CandidateEvaluationRecord).where(
                CandidateEvaluationRecord.thread_id == thread_id,
                CandidateEvaluationRecord.candidate_id == candidate_id,
            )
        ).first()
        score = float(item.get("evidence_match_score", 0.0))
        assessments = item.get("criterion_assessments", [])
        if existing is None:
            db.add(
                CandidateEvaluationRecord(
                    thread_id=thread_id,
                    job_id=job_id,
                    candidate_id=candidate_id,
                    evidence_match_score=score,
                    assessments=assessments,
                )
            )
        else:
            existing.evidence_match_score = score
            existing.assessments = assessments


@router.get("/recruitment")
def list_recruitment_workflows(
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
    db: Annotated[Session, Depends(get_db)],
):
    _ = current_user
    runs = db.scalars(
        select(RecruitmentRun).order_by(RecruitmentRun.updated_at.desc())
    ).all()
    return [
        {
            "thread_id": run.thread_id,
            "job_id": run.job_id,
            "job_title": run.job_title,
            "status": run.status,
            "created_by": run.created_by,
            "created_at": run.created_at.isoformat(),
            "updated_at": run.updated_at.isoformat(),
        }
        for run in runs
    ]


@router.post("/recruitment")
async def start_recruitment_workflow(
    request: WorkflowStartRequest,
    http_request: Request,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
    db: Annotated[Session, Depends(get_db)],
):
    graph = http_request.app.state.recruitment_graph
    thread_id = str(uuid4())
    config = {"configurable": {"thread_id": thread_id}}

    job_title = "Recruitment Run"
    if request.job_id:
        job = db.get(Job, request.job_id)
        if not job:
            raise HTTPException(status_code=404, detail="Job not found.")
        job_title = job.title

    initial_state = {
        "job_id": request.job_id,
        "job_description": request.job_description,
        "candidate_ids": request.candidate_ids,
        "top_k": request.top_k,
        "actor_email": current_user.email,
        "evidence_refresh_count": 0,
    }

    try:
        result = await run_in_threadpool(graph.invoke, initial_state, config)
        response_payload = build_response(thread_id, result)
        criteria = result.get("job_criteria") or {}
        resolved_title = criteria.get("job_title") or job_title
        db.add(
            RecruitmentRun(
                thread_id=thread_id,
                job_id=request.job_id,
                job_title=str(resolved_title)[:255],
                status=result.get("workflow_status", response_payload["status"]),
                created_by=current_user.email,
            )
        )
        db.commit()
        return response_payload
    except Exception as exc:
        logger.exception(
            "Recruitment workflow failed. Thread: %s",
            thread_id,
        )
        raise HTTPException(
            status_code=500,
            detail="Recruitment workflow failed. Check backend logs.",
        ) from exc


@router.post("/recruitment/{thread_id}/resume")
async def resume_recruitment_workflow(
    thread_id: str,
    request: WorkflowResumeRequest,
    http_request: Request,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer")),
    ],
    db: Annotated[Session, Depends(get_db)],
):
    graph = http_request.app.state.recruitment_graph
    config = {"configurable": {"thread_id": thread_id}}
    resume_payload = dict(request.resume)
    if (
        "shortlist_candidate_ids" in resume_payload
        or "action" in resume_payload
    ):
        resume_payload.setdefault("hr_actor_email", current_user.email)

    try:
        result = await run_in_threadpool(
            graph.invoke,
            Command(resume=resume_payload),
            config,
        )
        response_payload = build_response(thread_id, result)
        run = db.get(RecruitmentRun, thread_id)
        if run is not None:
            run.status = result.get(
                "workflow_status",
                response_payload["status"],
            )
            criteria = result.get("job_criteria") or {}
            if criteria.get("job_title"):
                run.job_title = str(criteria["job_title"])[:255]
        _persist_evaluations(
            db=db,
            thread_id=thread_id,
            job_id=run.job_id if run else result.get("job_id"),
            evaluations=result.get("evaluations"),
        )
        db.commit()
        return response_payload
    except Exception as exc:
        logger.exception(
            "Could not resume recruitment workflow. Thread: %s",
            thread_id,
        )
        raise HTTPException(
            status_code=400,
            detail=(
                "Could not resume workflow. Verify the thread ID "
                "and the required approval fields."
            ),
        ) from exc


@router.get("/recruitment/{thread_id}")
async def get_recruitment_workflow(
    thread_id: str,
    http_request: Request,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
):
    _ = current_user
    graph = http_request.app.state.recruitment_graph
    config = {"configurable": {"thread_id": thread_id}}

    try:
        snapshot = await run_in_threadpool(graph.get_state, config)
        if not snapshot.values:
            raise HTTPException(status_code=404, detail="Workflow not found.")

        return {
            "thread_id": thread_id,
            "status": snapshot.values.get("workflow_status", "in_progress"),
            "next_nodes": list(snapshot.next),
            "state": snapshot.values,
        }
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception(
            "Could not retrieve workflow state. Thread: %s",
            thread_id,
        )
        raise HTTPException(
            status_code=500,
            detail="Could not retrieve workflow state.",
        ) from exc
