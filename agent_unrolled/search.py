"""The lab's local document search and its replay/live public web search."""

import json
import re
from pathlib import Path

DATA = Path(__file__).with_name("data")
STOP_WORDS = set("a an and are can do does for how in is of on our the to what".split())
WEB_QUERY = "Slack free plan searchable message history site:slack.com"


def tokens(text):
    return re.findall(r"\w+", text.casefold())


def search_internal(query):
    """Return the one fictional product document with the most matching terms."""
    terms = set(tokens(query)) - STOP_WORDS
    best_score = 0
    hits = []
    for path in sorted((DATA / "docs").glob("*.md")):
        passage = path.read_text(encoding="utf-8").strip()
        score = len(terms.intersection(tokens(passage)))
        if score > best_score:
            best_score = score
            hits = [{"source": f"docs/{path.name}", "passage": passage}]
    return hits


def search_web(query):
    """Search with Tavily in live mode. Replay has one bundled Slack lookup."""
    from .model import mode

    if mode() != "live":
        if tokens(query) != tokens(WEB_QUERY):
            return []
        fixture = DATA / "slack_free_history.json"
        return [json.loads(fixture.read_text(encoding="utf-8"))]

    try:
        from tavily import TavilyClient
    except ImportError:
        raise RuntimeError("Install tavily-python to use live web search.") from None

    try:
        with TavilyClient() as client:
            response = client.search(query=query, max_results=3, timeout=20)
    except Exception:
        raise RuntimeError("Web search failed. Check connectivity and Tavily API access.") from None
    return [
        {"source": hit["url"], "passage": hit["content"]}
        for hit in response["results"]
        if hit.get("url") and hit.get("content")
    ]


def search_schema(name, description):
    return {
        "type": "function",
        "name": name,
        "description": description,
        "parameters": {
            "type": "object",
            "properties": {"query": {"type": "string"}},
            "required": ["query"],
            "additionalProperties": False,
        },
        "strict": True,
    }


SCHEMAS = [
    search_schema("search_internal", "Find a passage in our internal product documents."),
    search_schema("search_web", "Search the public web. Use only public terms in the query."),
]
SEARCHES = {"search_internal": search_internal, "search_web": search_web}
