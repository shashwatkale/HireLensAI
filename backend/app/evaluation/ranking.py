def candidate_ranking(
    chunk_results: list[dict],
    score_key: str,
) -> list[str]:
    """Convert chunk-level results into a unique candidate ranking.

    Each candidate is represented by their strongest matching chunk.
    """
    candidate_scores: dict[str, float] = {}

    for item in chunk_results:
        payload = item.get("payload") or {}
        candidate_id = payload.get("candidate_id")

        if not candidate_id:
            continue

        score = float(item.get(score_key, 0.0))
        current = candidate_scores.get(candidate_id)

        if current is None or score > current:
            candidate_scores[candidate_id] = score

    return sorted(
        candidate_scores,
        key=lambda candidate_id: candidate_scores[candidate_id],
        reverse=True,
    )
