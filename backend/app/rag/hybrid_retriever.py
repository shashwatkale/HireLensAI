import re
from collections import defaultdict

from qdrant_client import QdrantClient, models
from rank_bm25 import BM25Okapi
from sentence_transformers import CrossEncoder

from app.config import settings
from app.rag.model_clients import get_embeddings


def tokenize(text: str) -> list[str]:
    """Keep technical terms useful for resume search.

    Examples: Python, LangChain, RAG, PostgreSQL, CI/CD.
    """
    return re.findall(r"[a-zA-Z0-9+#.]+", text.lower())


class HybridResumeRetriever:
    def __init__(self):
        self.client = QdrantClient(url=settings.qdrant_url)
        self.embeddings = get_embeddings()
        self.collection_name = settings.qdrant_collection
        # CPU is intentional for the first local version.
        self.reranker = CrossEncoder(
            "BAAI/bge-reranker-base",
            device="cpu",
        )
        self.bm25 = None
        self.bm25_points = []
        self.refresh_bm25_index()

    def refresh_bm25_index(self):
        """Load all resume chunks from Qdrant and build an in-memory BM25 index.

        Call this after new resumes are indexed.
        """
        all_points = []
        offset = None

        while True:
            points, next_offset = self.client.scroll(
                collection_name=self.collection_name,
                limit=256,
                offset=offset,
                with_payload=True,
                with_vectors=False,
            )
            all_points.extend(points)
            if next_offset is None:
                break
            offset = next_offset

        self.bm25_points = [
            point
            for point in all_points
            if point.payload and point.payload.get("text")
        ]
        corpus = [
            tokenize(point.payload["text"])
            for point in self.bm25_points
        ]
        self.bm25 = BM25Okapi(corpus) if corpus else None

    @staticmethod
    def build_filter(
        candidate_ids: list[str] | None = None,
        sections: list[str] | None = None,
    ):
        conditions = []
        if candidate_ids:
            conditions.append(
                models.FieldCondition(
                    key="candidate_id",
                    match=models.MatchAny(any=candidate_ids),
                )
            )
        if sections:
            conditions.append(
                models.FieldCondition(
                    key="section",
                    match=models.MatchAny(any=sections),
                )
            )
        if not conditions:
            return None
        return models.Filter(must=conditions)

    def dense_search(
        self,
        query: str,
        limit: int = 30,
        candidate_ids: list[str] | None = None,
        sections: list[str] | None = None,
    ):
        query_vector = self.embeddings.embed_query(query)
        query_filter = self.build_filter(
            candidate_ids=candidate_ids,
            sections=sections,
        )
        response = self.client.query_points(
            collection_name=self.collection_name,
            query=query_vector,
            query_filter=query_filter,
            limit=limit,
            with_payload=True,
        )
        results = []
        for rank, point in enumerate(response.points, start=1):
            results.append(
                {
                    "point_id": str(point.id),
                    "rank": rank,
                    "dense_score": float(point.score),
                    "payload": point.payload or {},
                }
            )
        return results

    def sparse_search(
        self,
        query: str,
        limit: int = 30,
        candidate_ids: list[str] | None = None,
        sections: list[str] | None = None,
    ):
        if not self.bm25 or not self.bm25_points:
            return []

        allowed_candidates = set(candidate_ids or [])
        allowed_sections = set(sections or [])

        eligible = []
        for index, point in enumerate(self.bm25_points):
            payload = point.payload or {}
            if allowed_candidates and (
                payload.get("candidate_id") not in allowed_candidates
            ):
                continue
            if allowed_sections and (
                payload.get("section") not in allowed_sections
            ):
                continue
            eligible.append((index, point))

        if not eligible:
            return []

        query_tokens = tokenize(query)
        if not query_tokens:
            return []

        all_scores = self.bm25.get_scores(query_tokens)
        ranked = sorted(
            eligible,
            key=lambda item: all_scores[item[0]],
            reverse=True,
        )[:limit]

        results = []
        for rank, (index, point) in enumerate(ranked, start=1):
            results.append(
                {
                    "point_id": str(point.id),
                    "rank": rank,
                    "bm25_score": float(all_scores[index]),
                    "payload": point.payload or {},
                }
            )
        return results

    @staticmethod
    def reciprocal_rank_fusion(
        dense_results,
        sparse_results,
        k: int = 60,
    ):
        """RRF score = sum(1 / (k + rank)).

        Combines ranks rather than comparing raw dense and BM25 scores,
        which have different scales.
        """
        fused = {}

        for source_results in (dense_results, sparse_results):
            for item in source_results:
                point_id = item["point_id"]
                if point_id not in fused:
                    fused[point_id] = {
                        "point_id": point_id,
                        "rrf_score": 0.0,
                        "payload": item["payload"],
                        "dense_score": None,
                        "bm25_score": None,
                    }

                fused[point_id]["rrf_score"] += 1.0 / (k + item["rank"])

                if "dense_score" in item:
                    fused[point_id]["dense_score"] = item["dense_score"]
                if "bm25_score" in item:
                    fused[point_id]["bm25_score"] = item["bm25_score"]

        return sorted(
            fused.values(),
            key=lambda item: item["rrf_score"],
            reverse=True,
        )

    def rerank(
        self,
        query: str,
        fused_results: list[dict],
        top_n: int = 15,
    ):
        if not fused_results:
            return []

        candidates = fused_results[:top_n]
        pairs = [
            [query, item["payload"].get("text", "")]
            for item in candidates
        ]
        scores = self.reranker.predict(
            pairs,
            batch_size=8,
            show_progress_bar=False,
        )

        reranked = []
        for item, score in zip(candidates, scores):
            result = dict(item)
            result["rerank_score"] = float(score)
            reranked.append(result)

        return sorted(
            reranked,
            key=lambda item: item["rerank_score"],
            reverse=True,
        )

    @staticmethod
    def aggregate_by_candidate(reranked_results: list[dict]):
        """Aggregate evidence chunks at candidate level.

        The highest reranker score is used as the candidate's retrieval score
        so candidates with more chunks do not automatically gain an advantage.
        """
        grouped = defaultdict(list)

        for item in reranked_results:
            candidate_id = item["payload"].get("candidate_id")
            if candidate_id:
                grouped[candidate_id].append(item)

        candidates = []
        for candidate_id, evidence in grouped.items():
            evidence.sort(
                key=lambda item: item["rerank_score"],
                reverse=True,
            )
            candidates.append(
                {
                    "candidate_id": candidate_id,
                    "filename": evidence[0]["payload"].get("filename", ""),
                    "retrieval_score": evidence[0]["rerank_score"],
                    "evidence": [
                        {
                            "evidence_id": item.get("point_id", ""),
                            "text": item["payload"].get("text", ""),
                            "section": item["payload"].get("section"),
                            "page_number": item["payload"].get("page_number"),
                            "rerank_score": item["rerank_score"],
                        }
                        for item in evidence[:3]
                    ],
                }
            )

        return sorted(
            candidates,
            key=lambda item: item["retrieval_score"],
            reverse=True,
        )

    def search(
        self,
        query: str,
        candidate_ids: list[str] | None = None,
        sections: list[str] | None = None,
        dense_limit: int = 30,
        sparse_limit: int = 30,
        rerank_limit: int = 15,
    ):
        dense_results = self.dense_search(
            query,
            limit=dense_limit,
            candidate_ids=candidate_ids,
            sections=sections,
        )
        sparse_results = self.sparse_search(
            query,
            limit=sparse_limit,
            candidate_ids=candidate_ids,
            sections=sections,
        )
        fused_results = self.reciprocal_rank_fusion(
            dense_results,
            sparse_results,
        )
        reranked_results = self.rerank(
            query,
            fused_results,
            top_n=rerank_limit,
        )
        return self.aggregate_by_candidate(reranked_results)
