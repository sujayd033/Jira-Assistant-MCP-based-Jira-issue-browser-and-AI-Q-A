"""Browser automation via Playwright (optional dependency)."""
from __future__ import annotations

from urllib.parse import urlparse

from ..config import get_settings
from .base import BaseTool, ToolError, ToolResult


def _check_domain(url: str) -> None:
    allowed = get_settings().allowed_domains
    host = (urlparse(url).hostname or "").lower()
    if not url.startswith(("http://", "https://")):
        raise ToolError("url must start with http:// or https://", retryable=False)
    if allowed and not any(host == d or host.endswith("." + d) for d in allowed):
        raise ToolError(f"domain '{host}' is not in ALLOWED_BROWSER_DOMAINS", retryable=False)


class BrowserNavigateTool(BaseTool):
    name = "browser_navigate"
    description = "Open a URL in a real headless browser, wait for load, and return page title + visible text."
    input_schema = {
        "type": "object",
        "properties": {
            "url": {"type": "string", "format": "uri"},
            "wait_seconds": {"type": "number", "minimum": 0, "maximum": 15, "default": 2},
            "max_chars": {"type": "integer", "minimum": 500, "maximum": 50000, "default": 8000},
        },
        "required": ["url"],
    }

    def run(self, tool_input):
        self.validate(tool_input)
        url = tool_input["url"]
        _check_domain(url)
        try:
            from playwright.sync_api import sync_playwright
        except ImportError:
            raise ToolError("playwright is not installed: run `pip install playwright && playwright install chromium`", retryable=False)

        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            try:
                page = browser.new_page()
                page.goto(url, wait_until="domcontentloaded", timeout=45000)
                page.wait_for_timeout(int(tool_input.get("wait_seconds", 2) * 1000))
                title = page.title()
                text = page.inner_text("body")
            finally:
                browser.close()
        max_chars = tool_input.get("max_chars", 8000)
        return ToolResult(
            success=True,
            data={"url": url, "title": title, "text": text[:max_chars], "truncated": len(text) > max_chars},
        )


class BrowserClickTool(BaseTool):
    name = "browser_click"
    description = "Navigate to a URL, click an element matching a CSS selector, and return the resulting page text."
    input_schema = {
        "type": "object",
        "properties": {
            "url": {"type": "string", "format": "uri"},
            "selector": {"type": "string", "minLength": 1},
            "max_chars": {"type": "integer", "minimum": 500, "maximum": 50000, "default": 8000},
        },
        "required": ["url", "selector"],
    }
    sensitive = True  # clicking can submit forms / trigger actions

    def run(self, tool_input):
        self.validate(tool_input)
        url = tool_input["url"]
        _check_domain(url)
        try:
            from playwright.sync_api import sync_playwright
        except ImportError:
            raise ToolError("playwright is not installed", retryable=False)

        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            try:
                page = browser.new_page()
                page.goto(url, wait_until="domcontentloaded", timeout=45000)
                page.click(tool_input["selector"], timeout=15000)
                page.wait_for_load_state("domcontentloaded")
                title = page.title()
                text = page.inner_text("body")
                final_url = page.url
            finally:
                browser.close()
        max_chars = tool_input.get("max_chars", 8000)
        return ToolResult(
            success=True,
            data={"url": final_url, "title": title, "text": text[:max_chars]},
        )
