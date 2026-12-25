from typing import Literal

from pydantic import BaseModel, Field

EvidenceStatus = Literal[
    "demonstrated",
    "partially_demonstrated",
    "not_demonstrated",
    "unverified",
]


class EvidenceCitation(BaseModel):
    evidence_id: str
    quote: str
    section: str | None = None
    page_number: int | None = None


class CriterionAssessment(BaseModel):
    criterion_id: str
    criterion_name: str
    category: Literal["required", "preferred"]
    status: EvidenceStatus
    # Evidence grade, not a hiring probability.
    score: int = Field(ge=0, le=3)
    evidence: list[EvidenceCitation] = Field(default_factory=list)
    explanation: str


class CandidateEvaluation(BaseModel):
    candidate_id: str
    filename: str
    criterion_assessments: list[CriterionAssessment]
    # Evidence-match score only, never a final hiring decision.
    evidence_match_score: float = Field(ge=0, le=100)
    demonstrated_count: int = 0
    partially_demonstrated_count: int = 0
    not_demonstrated_count: int = 0
    unverified_count: int = 0
    review_notes: list[str] = Field(default_factory=list)


class CriteriaApproval(BaseModel):
    approved: bool
    edited_criteria: dict | None = None
    comments: str = ""


class HumanReviewDecision(BaseModel):
    action: Literal[
        "approve_report",
        "request_more_evidence",
        "reject_report",
    ]
    comments: str = ""
    shortlist_candidate_ids: list[str] = Field(default_factory=list)
    hr_actor_email: str | None = None
