"""LLM client abstraction: OpenAI, Anthropic, Ollama, or None.

`get_llm_client()` returns an object with `complete(prompt) -> str` and
`plan_json(system, user) -> dict`, or None when no provider is configured.
"""
from __future__ import annotations

import json
from typing import Any

from ..config import get_settings


class LLMClient:
    provider: str = "none"

    def complete(self, prompt: str, system: str | None = None) -> str:
        raise NotImplementedError

    def plan_json(self, system: str, user: str) -> dict[str, Any]:
        """Return parsed JSON from the model."""
        raw = self.complete(f"{system}\n\n{user}", system=None)
        return _extract_json(raw)


class OpenAIClient(LLMClient):
    provider = "openai"

    def __init__(self, api_key: str, model: str):
        from openai import OpenAI
        self.client = OpenAI(api_key=api_key)
        self.model = model

    def complete(self, prompt: str, system: str | None = None) -> str:
        messages = []
        if system:
            messages.append({"role": "system", "content": system})
        messages.append({"role": "user", "content": prompt})
        resp = self.client.chat.completions.create(model=self.model, messages=messages, temperature=0.2)
        return resp.choices[0].message.content or ""


class AnthropicClient(LLMClient):
    provider = "anthropic"

    def __init__(self, api_key: str, model: str):
        import anthropic
        self.client = anthropic.Anthropic(api_key=api_key)
        self.model = model

    def complete(self, prompt: str, system: str | None = None) -> str:
        resp = self.client.messages.create(
            model=self.model,
            max_tokens=4096,
            system=system or "You are a helpful assistant.",
            messages=[{"role": "user", "content": prompt}],
        )
        return "".join(block.text for block in resp.content if block.type == "text")


class OllamaClient(LLMClient):
    provider = "ollama"

    def __init__(self, base_url: str, model: str):
        self.base_url = base_url.rstrip("/")
        self.model = model

    def complete(self, prompt: str, system: str | None = None) -> str:
        import httpx
        payload = {"model": self.model, "prompt": prompt, "stream": False}
        if system:
            payload["system"] = system
        resp = httpx.post(f"{self.base_url}/api/generate", json=payload, timeout=120)
        resp.raise_for_status()
        return resp.json().get("response", "")


def _extract_json(raw: str) -> dict[str, Any]:
    raw = raw.strip()
    if raw.startswith("```"):
        raw = raw.strip("`")
        if raw.lower().startswith("json"):
            raw = raw[4:]
    start, end = raw.find("{"), raw.rfind("}")
    if start == -1 or end == -1:
        raise ValueError("model did not return JSON")
    return json.loads(raw[start : end + 1])


def get_llm_client() -> LLMClient | None:
    s = get_settings()
    try:
        if s.llm_provider == "openai" and s.openai_api_key:
            return OpenAIClient(s.openai_api_key, s.openai_model)
        if s.llm_provider == "anthropic" and s.anthropic_api_key:
            return AnthropicClient(s.anthropic_api_key, s.anthropic_model)
        if s.llm_provider == "ollama":
            return OllamaClient(s.ollama_base_url, s.ollama_model)
    except ImportError:
        return None
    return None
