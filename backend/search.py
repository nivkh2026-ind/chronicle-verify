"""Tavily live web search."""
import asyncio
import os

import httpx

TAVILY_URL = "https://api.tavily.com/search"


async def _tavily(client: httpx.AsyncClient, query: str):
    res = await client.post(
        TAVILY_URL,
        headers={"Authorization": f"Bearer {os.getenv('TAVILY_API_KEY')}"},
        json={"query": query, "search_depth": "basic", "max_results": 5, "include_answer": False},
    )
    if res.status_code != 200:
        raise RuntimeError(f"Tavily error {res.status_code}: {res.text[:200]}")
    return [
        {
            "title": r.get("title") or r.get("url"),
            "url": r.get("url"),
            "content": (r.get("content") or "")[:700],
        }
        for r in res.json().get("results", [])
    ]


async def search_web(queries, max_total: int = 8):
    async with httpx.AsyncClient(timeout=30) as client:
        results = await asyncio.gather(*[_tavily(client, q) for q in queries], return_exceptions=True)

    seen, out = set(), []
    for r in results:
        if isinstance(r, Exception):
            continue
        for item in r:
            if item["url"] in seen:
                continue
            seen.add(item["url"])
            out.append(item)

    if not out and results and all(isinstance(r, Exception) for r in results):
        raise RuntimeError(str(results[0]))
    return out[:max_total]