from app.evaluation.scorecard import (
    build_candidate_scorecard,
    build_comparison_report,
)


def sample_evaluation():
    return {
        "candidate_id": "candidate-001",
        "filename": "resume.pdf",
        "evidence_match_score": 66.67,
        "demonstrated_count": 1,
        "partially_demonstrated_count": 1,
        "not_demonstrated_count": 0,
        "unverified_count": 0,
        "review_notes": ["Human review required."],
        "criterion_assessments": [
            {
                "criterion_id": "required_1",
                "criterion_name": "Python",
                "category": "required",
                "status": "demonstrated",
                "score": 3,
                "explanation": "Project evidence found.",
                "evidence": [
                    {
                        "evidence_id": "chunk-001",
                        "quote": "Built Python applications.",
                        "section": "projects",
                        "page_number": 2,
                    }
                ],
            },
            {
                "criterion_id": "preferred_1",
                "criterion_name": "LangGraph",
                "category": "preferred",
                "status": "partially_demonstrated",
                "score": 2,
                "explanation": "Partial evidence found.",
                "evidence": [],
            },
        ],
    }


def test_candidate_scorecard_separates_criteria():
    result = build_candidate_scorecard(sample_evaluation())
    assert len(result["required_criteria"]) == 1
    assert len(result["preferred_criteria"]) == 1


def test_scorecard_preserves_evidence_citations():
    result = build_candidate_scorecard(sample_evaluation())
    evidence = result["required_criteria"][0]["evidence"]
    assert evidence[0]["evidence_id"] == "chunk-001"
    assert evidence[0]["page_number"] == 2


def test_comparison_report():
    report = build_comparison_report([sample_evaluation()])
    assert report["candidate_count"] == 1
    assert len(report["comparison"]) == 1


def test_comparison_report_has_scoring_disclaimer():
    report = build_comparison_report([sample_evaluation()])
    assert "not probabilities" in report["scoring_note"]
