"""Simple bearer-token auth + in-memory rate limiting middleware."""
from __future__ import annotations

import time
from collections import defaultdict, deque

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from ..config import get_settings

_bearer = HTTPBearer(auto_error=False)


def require_auth(creds: HTTPAuthorizationCredentials | None = Depends(_bearer)) -> None:
    settings = get_settings()
    if settings.environment == "development" and settings.auth_token == "change-me":
        # Allow open access in dev with default token; warn via health endpoint.
        return
    if creds is None or creds.credentials != settings.auth_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="invalid or missing bearer token",
        )


class RateLimitMiddleware:
    """Sliding-window per-IP rate limiter (pure ASGI)."""

    def __init__(self, app, limit_per_minute: int = 60):
        self.app = app
        self.limit = limit_per_minute
        self.hits: dict[str, deque[float]] = defaultdict(deque)

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        client = scope.get("client")
        ip = client[0] if client else "unknown"
        now = time.monotonic()
        window = self.hits[ip]
        while window and now - window[0] > 60:
            window.popleft()
        if len(window) >= self.limit:
            await self._too_many_requests(send)
            return
        window.append(now)
        await self.app(scope, receive, send)

    @staticmethod
    async def _too_many_requests(send):
        body = b'{"detail":"rate limit exceeded"}'
        await send({
            "type": "http.response.start",
            "status": 429,
            "headers": [(b"content-type", b"application/json"),
                        (b"retry-after", b"60")],
        })
        await send({"type": "http.response.body", "body": body})
