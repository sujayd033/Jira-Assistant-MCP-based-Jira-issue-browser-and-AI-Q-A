"""Web research tools: search + page extraction."""
from __future__ import annotations

import re

import requests
from bs4 import BeautifulSoup

from ..config import get_settings
from .base import BaseTool, ToolError, ToolResult

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"
    )
}
TIMEOUT = 20


def _check_url(url: str) -> str:
    if not url.startswith(("http://", "https://")):
        raise ToolError("URL must start with http:// or https://", retryable=False)
    return url


class WebSearchTool(BaseTool):
    name = "web_search"
    description = "Search the web and return titles, URLs and snippets."
    input_schema = {
        "type": "object",
        "properties": {
            "query": {"type": "string", "minLength": 1},
            "max_results": {"type": "integer", "minimum": 1, "maximum": 20, "default": 5},
        },
        "required": ["query"],
    }

    def run(self, tool_input):
        self.validate(tool_input)
        query = tool_input["query"].strip()
        max_results = tool_input.get("max_results", 5)
        settings = get_settings()

        if settings.search_provider == "serper" and settings.search_api_key:
            return self._serper(query, max_results, settings)
        try:
            return self._bing(query, max_results)
        except ToolError:
            return self._duckduckgo(query, max_results)

    def _serper(self, query, max_results, settings):
        resp = requests.post(
            "https://google.serper.dev/search",
            headers={"X-API-KEY": settings.search_api_key, "Content-Type": "application/json"},
            json={"q": query, "num": max_results},
            timeout=TIMEOUT,
        )
        resp.raise_for_status()
        organic = resp.json().get("organic", [])[:max_results]
        results = [
            {"title": r.get("title", ""), "url": r.get("link", ""), "snippet": r.get("snippet", "")}
            for r in organic
        ]
        return ToolResult(success=True, data={"query": query, "results": results, "provider": "serper"})

    def _bing(self, query, max_results):
        resp = requests.get(
            "https://www.bing.com/search",
            params={"q": query, "count": max_results},
            headers=HEADERS,
            timeout=TIMEOUT,
        )
        resp.raise_for_status()
        soup = BeautifulSoup(resp.text, "html.parser")
        results = []
        for item in soup.select("li.b_algo")[:max_results]:
            a = item.select_one("h2 a")
            if not a:
                continue
            snippet_el = item.select_one(".b_caption p") or item.select_one("p")
            href = a.get("href", "")
            href = _decode_bing_url(href)
            results.append(
                {
                    "title": a.get_text(strip=True),
                    "url": href,
                    "snippet": snippet_el.get_text(strip=True) if snippet_el else "",
                }
            )
        if not results:
            raise ToolError("bing returned no results")
        return ToolResult(
            success=True, data={"query": query, "results": results, "provider": "bing"}
        )

    def _duckduckgo(self, query, max_results):
        resp = requests.get(
            "https://html.duckduckgo.com/html/",
            params={"q": query},
            headers=HEADERS,
            timeout=TIMEOUT,
        )
        resp.raise_for_status()
        soup = BeautifulSoup(resp.text, "html.parser")
        results = []
        for res in soup.select(".result")[:max_results]:
            a = res.select_one(".result__a")
            snippet = res.select_one(".result__snippet")
            if not a:
                continue
            href = a.get("href", "")
            # DDG wraps links in a redirect; extract the uddg param
            m = re.search(r"uddg=([^&]+)", href)
            if m:
                from urllib.parse import unquote
                href = unquote(m.group(1))
            results.append(
                {
                    "title": a.get_text(strip=True),
                    "url": href,
                    "snippet": snippet.get_text(strip=True) if snippet else "",
                }
            )
        if not results:
            raise ToolError("search returned no results", retryable=True)
        return ToolResult(
            success=True, data={"query": query, "results": results, "provider": "duckduckgo"}
        )


def _decode_bing_url(href: str) -> str:
    """Bing wraps result URLs in /ck/a?...&u=a1<base64url>; decode when present."""
    if "bing.com/ck/a" not in href:
        return href
    from urllib.parse import parse_qs, urlparse
    qs = parse_qs(urlparse(href).query)
    u = qs.get("u", [""])[0]
    if u.startswith("a1"):
        import base64
        try:
            return base64.urlsafe_b64decode(u[2:] + "===").decode("utf-8", "replace")
        except Exception:
            return href
    return href


class WebExtractTool(BaseTool):
    name = "web_extract"
    description = "Fetch a web page and extract its main text content."
    input_schema = {
        "type": "object",
        "properties": {
            "url": {"type": "string", "format": "uri"},
            "max_chars": {"type": "integer", "minimum": 500, "maximum": 50000, "default": 8000},
        },
        "required": ["url"],
    }

    def run(self, tool_input):
        self.validate(tool_input)
        url = _check_url(tool_input["url"])
        max_chars = tool_input.get("max_chars", 8000)
        resp = requests.get(url, headers=HEADERS, timeout=TIMEOUT)
        resp.raise_for_status()
        soup = BeautifulSoup(resp.text, "html.parser")
        for tag in soup(["script", "style", "noscript", "header", "footer", "nav"]):
            tag.decompose()
        main = soup.find("main") or soup.find("article") or soup.body or soup
        text = re.sub(r"\n{3,}", "\n\n", main.get_text("\n", strip=True))
        title = soup.title.get_text(strip=True) if soup.title else ""
        return ToolResult(
            success=True,
            data={"url": url, "title": title, "text": text[:max_chars], "truncated": len(text) > max_chars},
        )

