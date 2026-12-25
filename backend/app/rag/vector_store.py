from uuid import uuid4

from qdrant_client import QdrantClient, models

from app.config import settings
from app.rag.model_clients import get_embeddings


class ResumeVectorStore:
    def __init__(self):
        self.client = QdrantClient(url=settings.qdrant_url)
        self.embeddings = get_embeddings()
        self.collection_name = settings.qdrant_collection
        self.vector_size = None
        self.initialize_collection()

    def initialize_collection(self):
        # Determine vector dimension from the actual model.
        sample = self.embeddings.embed_query(
            "HireLens embedding dimension verification"
        )
        self.vector_size = len(sample)

        if not self.client.collection_exists(self.collection_name):
            self.client.create_collection(
                collection_name=self.collection_name,
                vectors_config=models.VectorParams(
                    size=self.vector_size,
                    distance=models.Distance.COSINE,
                ),
            )

    def add_chunks(
        self,
        candidate_id: str,
        filename: str,
        chunks: list[dict],
    ):
        if not chunks:
            return 0

        texts = [chunk["text"] for chunk in chunks]
        vectors = self.embeddings.embed_documents(texts)

        points = []
        for chunk, vector in zip(chunks, vectors):
            points.append(
                models.PointStruct(
                    id=str(uuid4()),
                    vector=vector,
                    payload={
                        "candidate_id": candidate_id,
                        "filename": filename,
                        "section": chunk["section"],
                        "page_number": chunk["page_number"],
                        "text": chunk["text"],
                    },
                )
            )

        self.client.upsert(
            collection_name=self.collection_name,
            points=points,
            wait=True,
        )
        return len(points)

    def search(self, query: str, limit: int = 10):
        query_vector = self.embeddings.embed_query(query)
        results = self.client.query_points(
            collection_name=self.collection_name,
            query=query_vector,
            limit=limit,
            with_payload=True,
        )
        return [
            {
                "score": point.score,
                "candidate_id": point.payload["candidate_id"],
                "section": point.payload["section"],
                "page_number": point.payload["page_number"],
                "text": point.payload["text"],
            }
            for point in results.points
        ]
