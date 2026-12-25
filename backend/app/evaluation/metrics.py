import math


def precision_at_k(ranked_ids: list[str], relevant: set[str], k: int) -> float:
    if k <= 0:
        raise ValueError("k must be greater than zero")

    top_k = ranked_ids[:k]

    if not top_k:
        return 0.0

    hits = sum(1 for candidate_id in top_k if candidate_id in relevant)
    return hits / k


def recall_at_k(ranked_ids: list[str], relevant: set[str], k: int) -> float:
    if k <= 0:
        raise ValueError("k must be greater than zero")

    if not relevant:
        return 0.0

    retrieved = set(ranked_ids[:k])
    return len(retrieved & relevant) / len(relevant)


def reciprocal_rank(ranked_ids: list[str], relevant: set[str]) -> float:
    for rank, candidate_id in enumerate(ranked_ids, start=1):
        if candidate_id in relevant:
            return 1.0 / rank

    return 0.0


def dcg_at_k(
    ranked_ids: list[str],
    relevance: dict[str, int],
    k: int,
) -> float:
    score = 0.0

    for rank, candidate_id in enumerate(ranked_ids[:k], start=1):
        grade = relevance.get(candidate_id, 0)
        gain = (2**grade) - 1
        discount = math.log2(rank + 1)
        score += gain / discount

    return score


def ndcg_at_k(
    ranked_ids: list[str],
    relevance: dict[str, int],
    k: int,
) -> float:
    if k <= 0:
        raise ValueError("k must be greater than zero")

    actual_dcg = dcg_at_k(ranked_ids, relevance, k)

    ideal_ids = sorted(
        relevance,
        key=lambda candidate_id: relevance[candidate_id],
        reverse=True,
    )

    ideal_dcg = dcg_at_k(ideal_ids, relevance, k)

    if ideal_dcg == 0:
        return 0.0

    return actual_dcg / ideal_dcg


def evaluate_ranking(
    ranked_ids: list[str],
    relevance: dict[str, int],
    k_values: tuple[int, ...] = (3, 5, 10),
) -> dict:
    relevant = {
        candidate_id
        for candidate_id, grade in relevance.items()
        if grade > 0
    }

    result = {
        "mrr": reciprocal_rank(ranked_ids, relevant),
    }

    for k in k_values:
        result[f"precision@{k}"] = precision_at_k(ranked_ids, relevant, k)
        result[f"recall@{k}"] = recall_at_k(ranked_ids, relevant, k)
        result[f"ndcg@{k}"] = ndcg_at_k(ranked_ids, relevance, k)

    return result
