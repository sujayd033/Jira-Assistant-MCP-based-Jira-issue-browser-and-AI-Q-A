"""Generic HTTP API request tool and email drafting tool."""
from __future__ import annotations

import smtplib
from email.message import EmailMessage

import requests

from ..config import get_settings
from .base import BaseTool, ToolError, ToolResult

ALLOWED_METHODS = {"GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"}
BLOCKED_HOSTS = {"localhost", "127.0.0.1", "0.0.0.0", "::1", "169.254.169.254", "metadata.google.internal"}


def _validate_url(url: str) -> str:
    from urllib.parse import urlparse
    if not url.startswith(("http://", "https://")):
        raise ToolError("url must start with http:// or https://", retryable=False)
    host = (urlparse(url).hostname or "").lower()
    if host in BLOCKED_HOSTS or host.endswith(".internal") or host.endswith(".local"):
        raise ToolError(f"requests to '{host}' are not allowed", retryable=False)
    return url


class HttpRequestTool(BaseTool):
    name = "http_request"
    description = "Make an HTTP API request (GET/POST/PUT/PATCH/DELETE) and return status + JSON/text body."
    input_schema = {
        "type": "object",
        "properties": {
            "url": {"type": "string", "format": "uri"},
            "method": {"type": "string", "enum": sorted(ALLOWED_METHODS), "default": "GET"},
            "headers": {"type": "object", "additionalProperties": {"type": "string"}},
            "body": {},
            "params": {"type": "object"},
            "timeout": {"type": "integer", "minimum": 1, "maximum": 120, "default": 30},
        },
        "required": ["url"],
    }

    def run(self, tool_input):
        self.validate(tool_input)
        url = _validate_url(tool_input["url"])
        method = tool_input.get("method", "GET").upper()
        kwargs = {
            "headers": tool_input.get("headers") or {},
            "params": tool_input.get("params"),
            "timeout": min(int(tool_input.get("timeout", 30)), 120),
        }
        body = tool_input.get("body")
        if body is not None:
            kwargs["json"] = body
        resp = requests.request(method, url, **kwargs)
        try:
            payload = resp.json()
        except ValueError:
            payload = resp.text[:20000]
        return ToolResult(
            success=True,
            data={
                "status_code": resp.status_code,
                "url": resp.url,
                "body": payload,
                "headers": dict(resp.headers),
            },
        )


class EmailDraftTool(BaseTool):
    name = "email_draft"
    description = "Draft an email (to/subject/body). Drafting is safe; use email_send to actually send."
    input_schema = {
        "type": "object",
        "properties": {
            "to": {"type": "string"},
            "subject": {"type": "string"},
            "body": {"type": "string"},
        },
        "required": ["to", "subject", "body"],
    }

    def run(self, tool_input):
        self.validate(tool_input)
        return ToolResult(
            success=True,
            data={
                "draft": {
                    "to": tool_input["to"],
                    "subject": tool_input["subject"],
                    "body": tool_input["body"],
                },
                "note": "Email drafted. Use email_send with the same fields to send it (requires approval).",
            },
        )


class EmailSendTool(BaseTool):
    name = "email_send"
    description = "Send an email via the configured SMTP server. Requires explicit user approval."
    input_schema = {
        "type": "object",
        "properties": {
            "to": {"type": "string"},
            "subject": {"type": "string"},
            "body": {"type": "string"},
        },
        "required": ["to", "subject", "body"],
    }
    sensitive = True

    def run(self, tool_input):
        self.validate(tool_input)
        settings = get_settings()
        if not (settings.smtp_host and settings.smtp_from):
            raise ToolError("SMTP is not configured (set SMTP_HOST and SMTP_FROM)", retryable=False)
        msg = EmailMessage()
        msg["From"] = settings.smtp_from
        msg["To"] = tool_input["to"]
        msg["Subject"] = tool_input["subject"]
        msg.set_content(tool_input["body"])
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=30) as server:
            server.starttls()
            if settings.smtp_user:
                server.login(settings.smtp_user, settings.smtp_password)
            server.send_message(msg)
        return ToolResult(success=True, data={"sent_to": tool_input["to"], "subject": tool_input["subject"]})
