"""Health, stats, SSE stream, and config endpoints."""
from __future__ import annotations

import asyncio

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from ...agent.events import hub
from ...agent.llm import get_llm_client
from ...config import get_settings
from ...database import get_db
from ..deps import require_auth

router = APIRouter(tags=["system"])


@router.get("/api/health")
def health(db: Session = Depends(get_db)):
    settings = get_settings()
    client = get_llm_client()
    return {
        "status": "ok",
        "app": settings.app_name,
        "environment": settings.environment,
        "llm_provider": settings.llm_provider,
        "llm_available": client is not None,
        "auth_configured": settings.auth_token != "change-me",
        "database": settings.database_url.split("://", 1)[0],
    }


@router.get("/api/events")
async def events_stream():
    """Server-Sent Events stream of agent activity."""
    sub_id, _ = hub.subscribe()

    async def gen():
        try:
            async for chunk in hub.stream(sub_id):
                yield chunk
        except asyncio.CancelledError:
            pass

    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache",
                                      "X-Accel-Buffering": "no"})
