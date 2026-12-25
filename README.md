# HireLens AI

An AI-powered recruitment agent that automates resume screening, candidate evaluation, and shortlisting using local LLMs via Ollama and hybrid RAG retrieval.

---

## Tech Stack

**Backend**
- FastAPI + LangGraph (agentic workflow)
- PostgreSQL (candidate & job data)
- Qdrant (vector store for resume chunks)
- Ollama — `qwen3:4b` (LLM) + `qwen3-embedding:0.6b` (embeddings)
- Hybrid retrieval: BM25 + semantic search
- Alembic (migrations), SQLAlchemy, PyJWT

**Frontend**
- React 19 + TypeScript + Vite
- TailwindCSS v4, TanStack Query, Recharts
- Playwright (e2e tests)

---

## Architecture

```
Resume Upload → Document Parsing → Chunking → Vector Store (Qdrant)
                                                      ↓
Job Description → JD Analyzer → Hybrid Retriever → LangGraph Workflow
                                                      ↓
                                          Scorecard → Shortlist → HR Dashboard
```

---

## Prerequisites

- [Docker](https://www.docker.com/) & Docker Compose
- [Ollama](https://ollama.com/) running locally
- Node.js 20+ and Python 3.11+

Pull the required models:
```bash
ollama pull qwen3:4b
ollama pull qwen3-embedding:0.6b
```

---

## Getting Started

### 1. Start infrastructure

```bash
cd backend
docker compose up -d
```

This starts PostgreSQL on port `5433` and Qdrant on port `6333`.

### 2. Backend setup

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate        # Windows
# source .venv/bin/activate   # macOS/Linux

pip install -r requirements.txt

cp .env.example .env          # fill in your values

alembic upgrade head          # run migrations
uvicorn app.main:app --reload
```

API available at: `http://localhost:8000`  
Swagger docs: `http://localhost:8000/docs`

### 3. Frontend setup

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

App available at: `http://localhost:5173`

---

## Environment Variables

Copy `backend/.env.example` to `backend/.env` and set:

| Variable | Description |
|---|---|
| `POSTGRES_*` | PostgreSQL connection details |
| `QDRANT_URL` | Qdrant instance URL |
| `OLLAMA_BASE_URL` | Ollama server URL |
| `OLLAMA_LLM_MODEL` | LLM model name |
| `OLLAMA_EMBEDDING_MODEL` | Embedding model name |
| `AUTH_SECRET_KEY` | JWT signing secret |
| `DEFAULT_HR_EMAIL/PASSWORD` | Seed HR admin credentials |

---

## Running Tests

```bash
cd backend
pytest

cd frontend
npm run test:e2e
```

---

## Project Structure

```
ai-recruitment-agent/
├── backend/
│   ├── app/
│   │   ├── api/          # FastAPI route handlers
│   │   ├── workflows/    # LangGraph agent graph & nodes
│   │   ├── rag/          # Hybrid retriever & vector store
│   │   ├── ingestion/    # Document parsing & chunking
│   │   ├── extraction/   # Resume & contact extraction
│   │   ├── evaluation/   # Scoring, ranking, scorecard
│   │   ├── analysis/     # JD analyzer
│   │   ├── database/     # SQLAlchemy models & connection
│   │   └── auth/         # JWT security
│   ├── alembic/          # DB migrations
│   ├── tests/
│   └── docker-compose.yml
└── frontend/
    └── src/
        ├── pages/
        ├── components/
        ├── api/
        └── hooks/
```

---

## Default Login

After running migrations, a default HR admin is seeded:

- Email: as set in `DEFAULT_HR_EMAIL`
- Password: as set in `DEFAULT_HR_PASSWORD`

> ⚠️ Change these credentials before any deployment.
