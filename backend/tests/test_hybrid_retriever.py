from app.rag.hybrid_retriever import HybridResumeRetriever


def test_rrf_combines_dense_and_sparse_results():
    dense = [
        {
            "point_id": "chunk-1",
            "rank": 1,
            "dense_score": 0.90,
            "payload": {"candidate_id": "candidate-1"},
        },
        {
            "point_id": "chunk-2",
            "rank": 2,
            "dense_score": 0.80,
            "payload": {"candidate_id": "candidate-2"},
        },
    ]
    sparse = [
        {
            "point_id": "chunk-2",
            "rank": 1,
            "bm25_score": 8.5,
            "payload": {"candidate_id": "candidate-2"},
        },
        {
            "point_id": "chunk-1",
            "rank": 2,
            "bm25_score": 6.2,
            "payload": {"candidate_id": "candidate-1"},
        },
    ]

    results = HybridResumeRetriever.reciprocal_rank_fusion(dense, sparse)
    assert len(results) == 2
    assert results[0]["point_id"] in {"chunk-1", "chunk-2"}
    # Both retrieval methods contribute to both chunks.
    assert all(item["rrf_score"] > 0 for item in results)


def test_rrf_rewards_consistent_rankings():
    dense = [
        {
            "point_id": "A",
            "rank": 1,
            "dense_score": 0.9,
            "payload": {},
        }
    ]
    sparse = [
        {
            "point_id": "A",
            "rank": 1,
            "bm25_score": 10.0,
            "payload": {},
        }
    ]

    results = HybridResumeRetriever.reciprocal_rank_fusion(dense, sparse)
    expected = 2 / 61
    assert abs(results[0]["rrf_score"] - expected) < 0.000001


def test_candidate_aggregation():
    results = [
        {
            "rerank_score": 2.5,
            "payload": {
                "candidate_id": "candidate-1",
                "text": "Developed Python applications.",
                "section": "skills",
                "page_number": 1,
            },
        },
        {
            "rerank_score": 1.8,
            "payload": {
                "candidate_id": "candidate-1",
                "text": "Built a RAG project.",
                "section": "projects",
                "page_number": 2,
            },
        },
        {
            "rerank_score": 2.1,
            "payload": {
                "candidate_id": "candidate-2",
                "text": "Worked with Java.",
                "section": "skills",
                "page_number": 1,
            },
        },
    ]

    candidates = HybridResumeRetriever.aggregate_by_candidate(results)
    assert len(candidates) == 2
    assert candidates[0]["candidate_id"] == "candidate-1"
    assert candidates[0]["retrieval_score"] == 2.5
    assert len(candidates[0]["evidence"]) == 2
