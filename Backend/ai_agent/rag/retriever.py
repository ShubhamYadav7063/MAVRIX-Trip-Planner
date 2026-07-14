# Backend/ai_agent/rag/retriever.py
# Lazy-loaded RAG retriever — gracefully degrades if chromadb/sentence-transformers not installed

_collection = None
_model = None
_initialized = False
_init_failed = False

def _lazy_init():
    global _collection, _model, _initialized, _init_failed
    if _initialized or _init_failed:
        return
    try:
        import chromadb
        from sentence_transformers import SentenceTransformer

        client = chromadb.PersistentClient(path="./chroma_db")
        _collection = client.get_or_create_collection(name="travel_rag")
        _model = SentenceTransformer("all-MiniLM-L6-v2")
        _initialized = True
    except Exception as e:
        _init_failed = True
        print(f"[RAG] Initialization skipped (optional): {e}")


def retrieve_context(query: str, top_k: int = 3):
    """Retrieve context from vector DB. Returns empty list if RAG unavailable."""
    _lazy_init()
    
    if not _initialized or _collection is None or _model is None:
        return []

    try:
        query_embedding = _model.encode(query).tolist()
        results = _collection.query(
            query_embeddings=[query_embedding],
            n_results=top_k
        )

        retrieved = []
        if not results["documents"]:
            return []

        for i in range(len(results["documents"][0])):
            retrieved.append({
                "content": results["documents"][0][i],
                "metadata": results["metadatas"][0][i]
            })

        return retrieved
    except Exception as e:
        print(f"[RAG] Retrieval error: {e}")
        return []