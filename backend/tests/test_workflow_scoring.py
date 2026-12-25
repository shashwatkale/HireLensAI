from app.schemas.evaluation_schema import (
    CriterionAssessment,
    EvidenceCitation,
)
from app.schemas.job_schema import JobCriteria, SkillRequirement
from app.workflows.graph import route_after_criteria, route_after_review
from app.workflows.nodes import build_criteria, calculate_evidence_score


def test_required_skill_has_higher_weight():
    assessments = [
        CriterionAssessment(
            criterion_id="required_1",
            criterion_name="Python",
            category="required",
            status="demonstrated",
            score=3,
            evidence=[
                EvidenceCitation(
                    evidence_id="chunk-001",
                    quote="Built Python applications",
                    section="projects",
                    page_number=1,
                )
            ],
            explanation="Explicit project evidence.",
        ),
        CriterionAssessment(
            criterion_id="preferred_1",
            criterion_name="LangGraph",
            category="preferred",
            status="not_demonstrated",
            score=0,
            explanation="No evidence retrieved.",
        ),
    ]
    score = calculate_evidence_score(assessments)
    assert score == 66.67


def test_empty_assessments_return_zero():
    assert calculate_evidence_score([]) == 0.0


def test_job_criteria_are_converted_to_requirements():
    criteria = JobCriteria(
        job_title="GenAI Engineer",
        role_summary="Build AI applications",
        required_skills=[
            SkillRequirement(name="Python", aliases=["Python 3"]),
        ],
        preferred_skills=[
            SkillRequirement(
                name="LangGraph",
                aliases=["LangGraph framework"],
            ),
        ],
    )
    requirements = build_criteria(criteria)
    assert len(requirements) == 2
    assert requirements[0]["category"] == "required"
    assert requirements[1]["category"] == "preferred"


def test_criteria_approval_routes_correctly():
    assert (
        route_after_criteria({"criteria_approved": True})
        == "retrieve_candidates"
    )
    assert route_after_criteria({"criteria_approved": False}) == "__end__"


def test_human_review_approval_routes_to_report():
    assert (
        route_after_review(
            {"human_review_decision": {"action": "approve_report"}}
        )
        == "generate_report"
    )


def test_human_review_can_request_more_evidence():
    assert (
        route_after_review(
            {
                "human_review_decision": {
                    "action": "request_more_evidence"
                },
                "evidence_refresh_count": 1,
            }
        )
        == "extract_evidence"
    )


def test_human_review_stops_after_refresh_limit():
    assert (
        route_after_review(
            {
                "human_review_decision": {
                    "action": "request_more_evidence"
                },
                "evidence_refresh_count": 2,
            }
        )
        == "__end__"
    )
