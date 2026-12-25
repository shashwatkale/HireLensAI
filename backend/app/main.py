from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from langgraph.checkpoint.postgres import PostgresSaver

from app.api.analytics_routes import router as analytics_router
from app.api.audit_routes import router as audit_router
from app.api.auth_routes import router as auth_router
from app.api.candidate_routes import router as candidate_router
from app.api.evaluation_routes import router as evaluation_router
from app.api.job_routes import router as job_router
from app.api.resume_routes import router as resume_router
from app.api.shortlist_routes import router as shortlist_router
from app.api.workflow_routes import router as workflow_router
from app.auth.security import seed_default_hr_user
from app.config import settings
from app.database.connection import SessionLocal
from app.workflows.graph import build_recruitment_graph


@asynccontextmanager
async def lifespan(app: FastAPI):
    print(f"Starting {settings.app_name}")
    with SessionLocal() as db:
        seed_default_hr_user(db)
    checkpoint_url = settings.database_url.replace(
        "postgresql+psycopg://",
        "postgresql://",
        1,
    )
    with PostgresSaver.from_conn_string(checkpoint_url) as checkpointer:
        checkpointer.setup()
        app.state.recruitment_graph = build_recruitment_graph(checkpointer)
        yield
        app.state.recruitment_graph = None
    print("Shutting down HireLens AI")


app = FastAPI(
    title=settings.app_name,
    description="AI-powered recruitment and resume screening platform",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(resume_router)
app.include_router(candidate_router)
app.include_router(job_router)
app.include_router(workflow_router)
app.include_router(evaluation_router)
app.include_router(audit_router)
app.include_router(shortlist_router)
app.include_router(analytics_router)


@app.get("/")
async def root():
    return {
        "application": settings.app_name,
        "status": "running",
        "version": "1.0.0",
    }


@app.get("/api/v1/health")
async def health():
    return {
        "status": "healthy",
        "application": settings.app_name,
    }
