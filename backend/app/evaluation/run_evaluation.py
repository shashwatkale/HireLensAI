import json
import statistics
from pathlib import Path

from app.evaluation.metrics import evaluate_ranking
from app.evaluation.ranking import candidate_ranking
from app.rag.hybrid_retriever import HybridResumeRetriever

DATASET_PATH = (
    Path(__file__).resolve().parents[2]
    / "evaluation"
    / "datasets"
    / "recruitment_eval.json"
)

OUTPUT_PATH = (
    Path(__file__).resolve().parents[2]
    / "evaluation"
    / "results"
    / "benchmark_results.json"
)


def load_dataset():
    with DATASET_PATH.open("r", encoding="utf-8") as file:
        return json.load(file)


def evaluate_query(retriever, item):
    query = item["query"]
    relevance = item["relevant_candidates"]

    # 1. Dense retrieval
    dense_results = retriever.dense_search(query=query, limit=30)
    dense_ranking = candidate_ranking(dense_results, "dense_score")

    # 2. Sparse BM25 retrieval
    sparse_results = retriever.sparse_search(query=query, limit=30)
    sparse_ranking = candidate_ranking(sparse_results, "bm25_score")

    # 3. Hybrid RRF
    fused_results = retriever.reciprocal_rank_fusion(
        dense_results,
        sparse_results,
    )
    hybrid_ranking = candidate_ranking(fused_results, "rrf_score")

    # 4. Hybrid RRF + BGE reranking
    reranked_results = retriever.rerank(
        query=query,
        fused_results=fused_results,
        top_n=30,
    )
    reranked_ranking = candidate_ranking(reranked_results, "rerank_score")

    rankings = {
        "dense": dense_ranking,
        "bm25": sparse_ranking,
        "hybrid_rrf": hybrid_ranking,
        "hybrid_bge": reranked_ranking,
    }

    metrics = {
        name: evaluate_ranking(ranking, relevance)
        for name, ranking in rankings.items()
    }

    return {
        "query_id": item["query_id"],
        "job_title": item["job_title"],
        "rankings": rankings,
        "metrics": metrics,
    }


def aggregate_metrics(query_results):
    methods = ["dense", "bm25", "hybrid_rrf", "hybrid_bge"]
    summary = {}

    for method in methods:
        metric_names = query_results[0]["metrics"][method].keys()
        summary[method] = {}

        for metric_name in metric_names:
            values = [
                result["metrics"][method][metric_name]
                for result in query_results
            ]
            summary[method][metric_name] = round(statistics.mean(values), 4)

    return summary


def main():
    dataset = load_dataset()

    if not dataset:
        raise ValueError("Evaluation dataset is empty.")

    retriever = HybridResumeRetriever()
    query_results = []

    for item in dataset:
        print(f"Evaluating: {item['query_id']}")
        result = evaluate_query(retriever, item)
        query_results.append(result)

    summary = aggregate_metrics(query_results)
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)

    output = {
        "evaluation_query_count": len(query_results),
        "summary": summary,
        "query_results": query_results,
    }

    with OUTPUT_PATH.open("w", encoding="utf-8") as file:
        json.dump(output, file, indent=2)

    print("\n===== RETRIEVAL BENCHMARK =====")

    for method, metrics in summary.items():
        print(f"\n{method.upper()}")
        for name, value in metrics.items():
            print(f"{name}: {value}")

    print(f"\nSaved results to: {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
