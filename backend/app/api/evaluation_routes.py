from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request
from starlette.concurrency import run_in_threadpool

from app.auth.security import AuthenticatedUser, require_hr_roles
from app.evaluation.scorecard import (
    build_candidate_scorecard,
    build_comparison_report,
)

router = APIRouter(
    prefix="/api/v1/evaluations",
    tags=["Candidate Evaluation"],
)


@router.get("/{thread_id}/comparison")
async def get_comparison(
    thread_id: str,
    request: Request,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
):
    _ = current_user
    graph = request.app.state.recruitment_graph
    config = {"configurable": {"thread_id": thread_id}}

    try:
        snapshot = await run_in_threadpool(graph.get_state, config)

        if not snapshot.values:
            raise HTTPException(
                status_code=404,
                detail="Workflow not found.",
            )

        evaluations = snapshot.values.get("evaluations")
        if evaluations is None:
            raise HTTPException(
                status_code=409,
                detail="Candidate evaluations are not available yet.",
            )

        report = build_comparison_report(evaluations)
        return {
            "thread_id": thread_id,
            "status": snapshot.values.get("workflow_status"),
            "comparison": report,
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Could not generate candidate comparison.",
        ) from exc


@router.get("/{thread_id}/candidates/{candidate_id}")
async def get_candidate_scorecard(
    thread_id: str,
    candidate_id: str,
    request: Request,
    current_user: Annotated[
        AuthenticatedUser,
        Depends(require_hr_roles("hr_admin", "hr_reviewer", "recruiter")),
    ],
):
    _ = current_user
    graph = request.app.state.recruitment_graph
    config = {"configurable": {"thread_id": thread_id}}

    try:
        snapshot = await run_in_threadpool(graph.get_state, config)
        evaluations = snapshot.values.get("evaluations", [])

        evaluation = next(
            (
                item
                for item in evaluations
                if item["candidate_id"] == candidate_id
            ),
            None,
        )

        if evaluation is None:
            raise HTTPException(
                status_code=404,
                detail="Candidate evaluation not found.",
            )

        return build_candidate_scorecard(evaluation)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Could not retrieve candidate scorecard.",
        ) from exc
