"""Tool management endpoints."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ...database import get_db
from ...tools import registry
from ..deps import require_auth

router = APIRouter(prefix="/api/tools", tags=["tools"], dependencies=[Depends(require_auth)])


class ToolToggle(BaseModel):
    enabled: bool


@router.get("")
def list_tools(db: Session = Depends(get_db)):
    registry.seed_tool_configs(db)
    return registry.list_tools(db)


@router.post("/{name}/toggle")
def toggle_tool(name: str, body: ToolToggle, db: Session = Depends(get_db)):
    if not registry.set_tool_enabled(db, name, body.enabled):
        raise HTTPException(404, f"unknown tool '{name}'")
    return {"name": name, "enabled": body.enabled}
