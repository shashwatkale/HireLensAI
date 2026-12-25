from langgraph.graph import END, START, StateGraph

from app.workflows import nodes
from app.workflows.state import RecruitmentState


def route_after_criteria(state: RecruitmentState):
    if state.get("criteria_approved"):
        return "retrieve_candidates"
    return END


def route_after_validation(state: RecruitmentState):
    if state.get("validation_passed"):
        return "human_review"
    return END


def route_after_review(state: RecruitmentState):
    decision = state.get("human_review_decision", {})
    action = decision.get("action")

    if action == "approve_report":
        return "generate_report"

    if action == "request_more_evidence":
        if state.get("evidence_refresh_count", 0) <= 1:
            return "extract_evidence"
        return END

    return END


def route_after_report(state: RecruitmentState):
    decision = state.get("human_review_decision", {})
    if decision.get("shortlist_candidate_ids"):
        return "extract_contacts"
    return END


def build_recruitment_graph(checkpointer):
    builder = StateGraph(RecruitmentState)

    builder.add_node("analyze_jd", nodes.analyze_jd_node)
    builder.add_node("approve_criteria", nodes.approve_criteria_node)
    builder.add_node("retrieve_candidates", nodes.retrieve_candidates_node)
    builder.add_node("extract_evidence", nodes.extract_evidence_node)
    builder.add_node("evaluate_candidates", nodes.evaluate_candidates_node)
    builder.add_node(
        "validate_evaluations",
        nodes.validate_evaluations_node,
    )
    builder.add_node("human_review", nodes.human_review_node)
    builder.add_node("generate_report", nodes.generate_report_node)
    builder.add_node("extract_contacts", nodes.extract_contacts_node)

    builder.add_edge(START, "analyze_jd")
    builder.add_edge("analyze_jd", "approve_criteria")

    builder.add_conditional_edges(
        "approve_criteria",
        route_after_criteria,
        {
            "retrieve_candidates": "retrieve_candidates",
            END: END,
        },
    )

    builder.add_edge("retrieve_candidates", "extract_evidence")
    builder.add_edge("extract_evidence", "evaluate_candidates")
    builder.add_edge("evaluate_candidates", "validate_evaluations")
    builder.add_conditional_edges(
        "validate_evaluations",
        route_after_validation,
        {
            "human_review": "human_review",
            END: END,
        },
    )

    builder.add_conditional_edges(
        "human_review",
        route_after_review,
        {
            "generate_report": "generate_report",
            "extract_evidence": "extract_evidence",
            END: END,
        },
    )

    builder.add_conditional_edges(
        "generate_report",
        route_after_report,
        {
            "extract_contacts": "extract_contacts",
            END: END,
        },
    )
    builder.add_edge("extract_contacts", END)

    return builder.compile(checkpointer=checkpointer)
