from langchain_ollama import ChatOllama, OllamaEmbeddings

from app.config import settings


def get_llm():
    return ChatOllama(
        model=settings.ollama_llm_model,
        base_url=settings.ollama_base_url,
        temperature=0,
        num_ctx=4096,
        num_predict=2048,
        reasoning=False,
    )


def get_embeddings():
    return OllamaEmbeddings(
        model=settings.ollama_embedding_model,
        base_url=settings.ollama_base_url,
    )


def test_llm():
    llm = get_llm()
    response = llm.invoke(
        "Explain RAG in two sentences."
    )
    return response.content


def test_embeddings():
    embeddings = get_embeddings()
    vector = embeddings.embed_query(
        "Python developer with RAG and LangChain experience"
    )
    return {
        "dimensions": len(vector),
        "sample": vector[:5],
    }


if __name__ == "__main__":
    print("\nTesting Qwen3 LLM...\n")
    print(test_llm())

    print("\nTesting Qwen3 Embeddings...\n")
    print(test_embeddings())
