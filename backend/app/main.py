"""AgentFlow backend entrypoint."""
from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .api.deps import RateLimitMiddleware
from .api.routes import system, tasks, tools
from .config import get_settings
from .database import SessionLocal, init_db
from .tools import registry

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    db = SessionLocal()
    try:
        registry.seed_tool_configs(db)
    finally:
        db.close()
    yield


app = FastAPI(title=settings.app_name, version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(RateLimitMiddleware, limit_per_minute=settings.rate_limit_per_minute)

app.include_router(tasks.router)
app.include_router(tools.router)
app.include_router(system.router)


@app.get("/")
def root():
    return {"app": settings.app_name, "docs": "/docs"}
