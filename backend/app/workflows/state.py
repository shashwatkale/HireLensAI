from typing_extensions import TypedDict


class RecruitmentState(TypedDict, total=False):
    # Input
    job_id: str | None
    job_description: str
    candidate_ids: list[str] | None
    top_k: int
    actor_email: str

    # JD analysis
    job_criteria: dict
    criteria_approved: bool
    criteria_comments: str

    # Retrieval
    retrieved_candidates: list[dict]
    evidence_by_candidate: dict[str, list[dict]]

    # Evaluation
    evaluations: list[dict]
    validation_passed: bool
    validation_errors: list[str]

    # Human review
    human_review_decision: dict
    review_comments: str
    evidence_refresh_count: int
    shortlisted_contacts: list[dict]

    # Output
    final_report: dict
    workflow_status: str
    error: str | None
