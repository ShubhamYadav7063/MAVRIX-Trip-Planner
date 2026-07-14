import chromadb

from sentence_transformers import (
    SentenceTransformer
)

from ai_agent.rag.travel_data import (
    TRAVEL_DATA
)

# =====================================
# CHROMA SETUP
# =====================================

client = chromadb.PersistentClient(
    path="./chroma_db"
)

collection = client.get_or_create_collection(
    name="travel_rag"
)

# =====================================
# EMBEDDING MODEL
# =====================================

model = SentenceTransformer(
    "all-MiniLM-L6-v2"
)

# =====================================
# INSERT DATA
# =====================================

for item in TRAVEL_DATA:

    embedding = model.encode(
        item["content"]
    ).tolist()

    collection.add(

        ids=[item["id"]],

        embeddings=[embedding],

        documents=[
            item["content"]
        ],

        metadatas=[

            {
                "title":
                    item["title"],

                "type":
                    item["type"]
            }
        ]
    )

print(
    "✅ ChromaDB initialized successfully"
)