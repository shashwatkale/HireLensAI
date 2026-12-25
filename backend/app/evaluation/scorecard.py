def build_candidate_scorecard(evaluation: dict) -> dict:
    assessments = evaluation["criterion_assessments"]

    required = []
    preferred = []

    for assessment in assessments:
        item = {
            "criterion_id": assessment["criterion_id"],
            "criterion_name": assessment["criterion_name"],
            "status": assessment["status"],
            "score": assessment["score"],
            "explanation": assessment["explanation"],
            "evidence": assessment.get("evidence", []),
        }

        if assessment["category"] == "required":
            required.append(item)
        else:
            preferred.append(item)

    return {
        "candidate_id": evaluation["candidate_id"],
        "filename": evaluation["filename"],
        "evidence_match_score": evaluation["evidence_match_score"],
        "required_criteria": required,
        "preferred_criteria": preferred,
        "summary": {
            "demonstrated": evaluation["demonstrated_count"],
            "partially_demonstrated": evaluation[
                "partially_demonstrated_count"
            ],
            "not_demonstrated": evaluation["not_demonstrated_count"],
            "unverified": evaluation["unverified_count"],
        },
        "review_notes": evaluation["review_notes"],
    }


def build_comparison_report(evaluations: list[dict]) -> dict:
    scorecards = [build_candidate_scorecard(item) for item in evaluations]

    return {
        "candidate_count": len(scorecards),
        "scorecards": scorecards,
        "comparison": [
            {
                "candidate_id": item["candidate_id"],
                "filename": item["filename"],
                "evidence_match_score": item["evidence_match_score"],
                **item["summary"],
            }
            for item in scorecards
        ],
        "scoring_note": (
            "Evidence-match scores summarize retrieved evidence "
            "against configured criteria. They are not probabilities, "
            "predictions of job performance, or automatic hiring decisions."
        ),
    }
