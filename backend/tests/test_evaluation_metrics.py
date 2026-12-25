from app.evaluation.metrics import (
    evaluate_ranking,
    ndcg_at_k,
    precision_at_k,
    recall_at_k,
    reciprocal_rank,
)
from app.evaluation.ranking import candidate_ranking


def test_precision_at_k():
    ranked = ["A", "B", "C", "D"]
    relevant = {"A", "C"}
    assert precision_at_k(ranked, relevant, 2) == 0.5


def test_recall_at_k():
    ranked = ["A", "B", "C", "D"]
    relevant = {"A", "C", "E"}
    assert recall_at_k(ranked, relevant, 3) == 2 / 3


def test_reciprocal_rank():
    ranked = ["A", "B", "C"]
    relevant = {"C"}
    assert reciprocal_rank(ranked, relevant) == 1 / 3


def test_ndcg_at_k():
    ranked = ["A", "B", "C"]
    relevance = {"A": 3, "B": 1, "C": 2}
    score = ndcg_at_k(ranked, relevance, 3)
    assert 0 < score <= 1


def test_perfect_ndcg():
    ranked = ["A", "B", "C"]
    relevance = {"A": 3, "B": 2, "C": 1}
    assert ndcg_at_k(ranked, relevance, 3) == 1.0


def test_candidate_ranking_deduplicates_chunks():
    chunks = [
        {"dense_score": 0.95, "payload": {"candidate_id": "A"}},
        {"dense_score": 0.80, "payload": {"candidate_id": "A"}},
        {"dense_score": 0.90, "payload": {"candidate_id": "B"}},
    ]
    ranking = candidate_ranking(chunks, "dense_score")
    assert ranking == ["A", "B"]


def test_evaluation_returns_expected_metrics():
    ranking = ["A", "B", "C"]
    relevance = {"A": 3, "B": 0, "C": 2}
    result = evaluate_ranking(ranking, relevance)
    assert result["mrr"] == 1.0
    assert "recall@5" in result
    assert "ndcg@10" in result
