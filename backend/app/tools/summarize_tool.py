"""Text summarization: LLM when configured, otherwise real extractive summarization."""
from __future__ import annotations

import re
from collections import Counter

from .base import BaseTool, ToolError, ToolResult

STOPWORDS = {
    "the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for", "of", "with",
    "by", "is", "are", "was", "were", "be", "been", "it", "its", "this", "that", "these",
    "those", "as", "from", "not", "no", "can", "will", "has", "have", "had", "do", "does",
    "did", "we", "you", "they", "he", "she", "i", "our", "your", "their", "his", "her",
}


class SummarizeTool(BaseTool):
    name = "summarize_text"
    description = "Summarize a block of text. Uses the configured LLM when available, otherwise extractive summarization."
    input_schema = {
        "type": "object",
        "properties": {
            "text": {"type": "string", "minLength": 50},
            "max_sentences": {"type": "integer", "minimum": 1, "maximum": 20, "default": 5},
        },
        "required": ["text"],
    }

    def run(self, tool_input):
        self.validate(tool_input)
        text = tool_input["text"]
        max_sentences = tool_input.get("max_sentences", 5)

        from ..agent.llm import get_llm_client
        client = get_llm_client()
        if client is not None:
            try:
                summary = client.complete(
                    "Summarize the following text in "
                    f"{max_sentences} concise sentences. Return only the summary.\n\n{text[:12000]}"
                )
                return ToolResult(success=True, data={"summary": summary.strip(), "method": "llm"})
            except Exception as exc:  # fall through to extractive
                llm_error = str(exc)
        else:
            llm_error = "no LLM configured"

        summary = _extractive_summary(text, max_sentences)
        return ToolResult(
            success=True,
            data={"summary": summary, "method": "extractive", "llm_note": llm_error},
        )


def _extractive_summary(text: str, max_sentences: int) -> str:
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", text) if len(s.strip()) > 20]
    if len(sentences) <= max_sentences:
        return " ".join(sentences)
    words = re.findall(r"[a-zA-Z]+", text.lower())
    freq = Counter(w for w in words if w not in STOPWORDS and len(w) > 2)
    scored = []
    for i, sent in enumerate(sentences):
        sw = [w for w in re.findall(r"[a-zA-Z]+", sent.lower()) if w in freq]
        score = sum(freq[w] for w in sw) / max(len(sw), 1)
        scored.append((score, i))
    top = sorted(scored, key=lambda x: -x[0])[:max_sentences]
    top.sort(key=lambda x: x[1])
    return " ".join(sentences[i] for _, i in top)
