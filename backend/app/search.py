"""Web search and page fetching for the Search agent.

Providers:
- tavily: Tavily search API (needs TAVILY_API_KEY), returns page text with the results.
- ddgs:   DuckDuckGo through the free `ddgs` package; pages are then fetched and cleaned here.
- mock:   fixed offline sources, so the demo and the tests run with no network.

Fetching is limited to public http(s) addresses: hosts that resolve to private, loopback or
link-local addresses are refused, also after redirects, so a search result cannot make the
server read its own network.
"""

import ipaddress
import re
import socket
from urllib.parse import urljoin, urlparse

from app import config


class SearchError(RuntimeError):
    pass


def provider_name() -> str:
    p = config.SEARCH_PROVIDER
    if p == "auto":
        return "tavily" if config.TAVILY_API_KEY else "ddgs"
    return p


def search(query: str, max_results: int) -> list[dict]:
    """Results as [{"title", "url", "snippet", "content"}]; `content` may be empty (fetch it later)."""
    p = provider_name()
    if p == "mock":
        return mock_search(query, max_results)
    if p == "tavily":
        return _tavily(query, max_results)
    return _ddgs(query, max_results)


def _ddgs(query: str, max_results: int) -> list[dict]:
    try:
        from ddgs import DDGS
    except ImportError as exc:  # pragma: no cover
        raise SearchError("The ddgs package is not installed.") from exc
    try:
        rows = DDGS().text(query, max_results=max_results) or []
    except Exception as exc:  # ddgs raises its own exception types, including "no results"
        if "no results" in str(exc).lower():
            return []
        raise SearchError(f"DuckDuckGo search failed: {exc}") from exc
    return [
        {"title": r.get("title", ""), "url": r.get("href") or r.get("url", ""), "snippet": r.get("body", ""), "content": ""}
        for r in rows
        if r.get("href") or r.get("url")
    ]


def _tavily(query: str, max_results: int) -> list[dict]:
    import httpx

    if not config.TAVILY_API_KEY:
        raise SearchError("TAVILY_API_KEY is empty in backend/.env.")
    try:
        r = httpx.post(
            "https://api.tavily.com/search",
            headers={"Authorization": f"Bearer {config.TAVILY_API_KEY}"},
            json={"query": query, "max_results": max_results, "search_depth": "basic", "include_raw_content": True},
            timeout=30,
        )
        r.raise_for_status()
    except httpx.HTTPError as exc:
        raise SearchError(f"Tavily search failed: {exc}") from exc
    out = []
    for item in r.json().get("results", []):
        raw = item.get("raw_content") or ""
        out.append(
            {
                "title": item.get("title", ""),
                "url": item.get("url", ""),
                "snippet": item.get("content", ""),
                "content": clean_text(raw)[: config.SOURCE_CHARS] if raw else "",
            }
        )
    return out


# ------------------------------------------------------------------ fetching

_UA = "Mozilla/5.0 (compatible; ResearchAssistant/1.0; +https://github.com/)"


def _public_host(host: str) -> bool:
    try:
        infos = socket.getaddrinfo(host, None)
    except socket.gaierror:
        return False
    for info in infos:
        ip = ipaddress.ip_address(info[4][0].split("%")[0])
        if not ip.is_global or ip.is_multicast:
            return False
    return True


def is_safe_url(url: str) -> bool:
    u = urlparse(url)
    return u.scheme in ("http", "https") and bool(u.hostname) and _public_host(u.hostname)


def fetch_text(url: str) -> str:
    """Download a public web page and return its readable text ('' when it can't be read)."""
    import httpx

    current = url
    try:
        with httpx.Client(timeout=config.FETCH_TIMEOUT, headers={"User-Agent": _UA}, follow_redirects=False) as client:
            for _ in range(4):
                if not is_safe_url(current):
                    return ""
                with client.stream("GET", current) as r:
                    if r.is_redirect and "location" in r.headers:
                        current = urljoin(current, r.headers["location"])
                        continue
                    if r.status_code != 200 or "html" not in r.headers.get("content-type", "text/html"):
                        return ""
                    body = b""
                    for chunk in r.iter_bytes():
                        body += chunk
                        if len(body) > 2_000_000:
                            break
                    html = body.decode(r.encoding or "utf-8", errors="replace")
                    return clean_text(html)[: config.SOURCE_CHARS]
    except (httpx.HTTPError, ValueError, OSError):
        return ""
    return ""


def clean_text(html: str) -> str:
    """Readable text from HTML: drops scripts, menus and footers, keeps paragraphs and headings."""
    if "<" not in html:
        return re.sub(r"\s+", " ", html).strip()
    try:
        from bs4 import BeautifulSoup
    except ImportError:  # pragma: no cover
        return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", html)).strip()
    soup = BeautifulSoup(html, "html.parser")
    for tag in soup(["script", "style", "noscript", "nav", "header", "footer", "aside", "form", "svg", "iframe"]):
        tag.decompose()
    root = soup.find("article") or soup.find("main") or soup.body or soup
    parts = []
    for el in root.find_all(["h1", "h2", "h3", "p", "li"]):
        text = " ".join(el.get_text(" ", strip=True).split())
        if len(text) >= 40 or el.name.startswith("h"):
            parts.append(text)
    return "\n".join(parts) if parts else " ".join(root.get_text(" ", strip=True).split())


# ------------------------------------------------------------------ mock

_MOCK_FACTS = [
    ("Overview", "A broad overview of {q}: what it is, where it came from and why it matters today. "
     "It names the main ideas, the people and groups involved, and the open questions researchers still argue about."),
    ("How it works", "A technical explainer on {q}. It walks through the main parts step by step, "
     "gives two worked examples, and lists the usual mistakes beginners make."),
    ("Benefits and trade-offs", "An analysis of the benefits and costs of {q}. Benefits include speed and lower cost at scale; "
     "the trade-offs are setup effort, the need for good data and new risks that need monitoring."),
    ("Recent developments", "A news roundup on {q} from the last year: new tools, two large studies, "
     "and a policy debate about standards and safety."),
    ("Case studies", "Three case studies on {q} from a hospital, a school district and a logistics company, "
     "with what worked, what failed and the measured results after twelve months."),
    ("Criticism", "A critical essay on {q}. It argues that many claims are overstated, points to weak evidence in early studies, "
     "and suggests what better evaluation would look like."),
    ("Future outlook", "An outlook piece on where {q} is heading over the next five years, "
     "covering likely adoption, the skills people will need and the risks to watch."),
    ("Beginner guide", "A beginner's guide to {q} with definitions of key terms, a short history timeline and a reading list."),
]


_MOCK_KEYS = [("benefit", 2), ("trade-off", 2), ("recent", 3), ("criticism", 5), ("limitation", 5), ("case stud", 4),
              ("future", 6), ("outlook", 6), ("what is", 0), ("how does", 1)]


def mock_search(query: str, max_results: int) -> list[dict]:
    """Deterministic offline results: a query's keywords pick its first source, the next one in the corpus follows."""
    q = query.lower()
    start = next((i for k, i in _MOCK_KEYS if k in q), sum(map(ord, q)) % len(_MOCK_FACTS))
    topic = re.sub(r"^(what is|how does)\s+|\s+(work|benefits and trade-offs|recent developments and evidence|criticism and limitations)$",
                   "", re.sub(r"\s+", " ", query).strip().rstrip("?"), flags=re.I)[:80] or "the topic"
    out = []
    for i in range(min(max_results, 2)):
        title, text = _MOCK_FACTS[(start + i * 7) % len(_MOCK_FACTS)]
        slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")
        out.append(
            {
                "title": f"{title} | Mock Library",
                "url": f"https://example.org/mock/{slug}",
                "snippet": text.format(q=topic)[:160],
                "content": text.format(q=topic),
            }
        )
    return out
