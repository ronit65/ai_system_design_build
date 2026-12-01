#!/usr/bin/env python3
"""Build a static multi-page website from README.md into ./site"""
import html, json, re, shutil, sys
from pathlib import Path
import markdown

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "site"
SRC = (ROOT / "guide" / "README.md").read_text(encoding="utf-8")
TPL = Path(__file__).resolve().parent

PARTS = [
    ("Getting started", ["about-this-ai-system-design-guide", "what-is-ai-system-design", "who-is-this-ai-system-design-guide-for",
        "what-will-we-learn-in-this-ai-system-design-guide", "how-to-use-this-ai-system-design-guide", "ai-system-design-learning-path",
        "why-study-ai-system-design", "how-is-ai-system-design-different-from-regular-system-design", "llm-recap", "the-big-picture"]),
    ("Inference foundations", ["inference-server", "ai-hardware-gpu-tpu-and-lpu", "tokens-latency-and-throughput", "prefill-and-decode-the-two-phases-of-llm-inference"]),
    ("Scaling", ["scaling-ai-systems", "auto-scaling-for-ai", "back-of-the-envelope-estimation-for-ai", "load-balancing-for-llm-servers"]),
    ("Caching and routing", ["caching-in-ai", "llm-routing-model-routing"]),
    ("Retrieval and RAG", ["vector-database", "rag-retrieval-augmented-generation", "context-window-management", "embeddings-pipeline"]),
    ("Serving infrastructure", ["streaming-responses", "async-processing-for-long-ai-tasks", "message-queues-in-ai-systems", "rate-limiting-in-ai", "ai-gateway"]),
    ("AI agents", ["ai-agents-and-agentic-systems", "tool-calling", "model-context-protocol-mcp", "agent-skills", "structured-output", "memory-for-ai-agents", "multi-agent-systems"]),
    ("Multimodal and voice", ["multimodal-systems"]),
    ("Safety and privacy", ["guardrails-and-safety", "data-privacy-and-compliance"]),
    ("Quality", ["observability-in-ai-systems", "evaluation-pipeline", "prompt-management"]),
    ("Cost and performance", ["cost-optimization", "multi-tenancy", "fine-tuning-infrastructure", "inference-optimization", "fault-tolerance"]),
    ("Interview playbook", ["how-to-solve-any-ai-system-design-problem", "real-world-ai-system-case-studies", "ai-system-design-interview-questions",
        "quick-summary", "ai-system-design-key-concepts-glossary", "ai-system-design-faqs"]),
]
PART_BLURB = {
    "Getting started": "What AI system design is, who it is for, and the big picture.",
    "Inference foundations": "Inference servers, GPUs, tokens, latency, prefill and decode.",
    "Scaling": "Parallelism, autoscaling, estimation and LLM-aware load balancing.",
    "Caching and routing": "KV, prompt, semantic and embedding caches; model routing.",
    "Retrieval and RAG": "Vector databases, RAG variants, context and embeddings.",
    "Serving infrastructure": "Streaming, async work, queues, rate limits and gateways.",
    "AI agents": "Agents, tools, MCP, skills, memory and multi-agent systems.",
    "Multimodal and voice": "Images, audio, realtime voice and on-device inference.",
    "Safety and privacy": "Guardrails, prompt injection, red teaming and compliance.",
    "Quality": "Observability, evaluation, LLM-as-judge and prompt management.",
    "Cost and performance": "Cost levers, multi-tenancy, fine-tuning and inference tricks.",
    "Interview playbook": "An 8-step framework, case studies, questions and glossary.",
}

def slugify(text, sep="-"):
    t = re.sub(r"<[^>]+>", "", text).strip().lower()
    t = re.sub(r"[^\w\- ]", "", t)
    return t.replace(" ", "-")

# ---- split README into H2 chapters (fence aware) ----
lines = SRC.splitlines()
chapters, cur, fence = [], None, False
for ln in lines:
    if ln.startswith("```"):
        fence = not fence
    if not fence and ln.startswith("## "):
        cur = {"title": ln[3:].strip(), "lines": []}
        chapters.append(cur)
        continue
    if cur is not None:
        cur["lines"].append(ln)
for c in chapters:
    c["slug"] = slugify(c["title"])
by_slug = {c["slug"]: c for c in chapters}
order = [s for _, ss in PARTS for s in ss]
missing = [s for s in order if s not in by_slug]
unplaced = [c["slug"] for c in chapters if c["slug"] not in order]
if missing:
    sys.exit(f"missing chapters: {missing}")
print("not placed (skipped):", unplaced)
part_of = {s: p for p, ss in PARTS for s in ss}

# ---- map every heading anchor to its page ----
anchor_page = {}
for s in order:
    anchor_page[s] = s
    f = False
    for ln in by_slug[s]["lines"]:
        if ln.startswith("```"):
            f = not f
        m = re.match(r"^(#{3,6}) (.+)", ln)
        if not f and m:
            anchor_page.setdefault(slugify(m.group(2)), s)

def fix_link(m):
    a = m.group(1)
    page = anchor_page.get(a)
    if not page:
        return m.group(0)
    return f'href="/{page}"' if page == a else f'href="/{page}#{a}"'

def render(md_lines):
    text = "\n".join(md_lines).strip()
    # trailing horizontal rules / promo footer at chapter end
    text = re.sub(r"(\n---\s*)+$", "", text)
    text = re.sub(r"```mermaid\n(.*?)```", lambda m: '<pre class="mermaid">\n' + html.escape(m.group(1)) + "</pre>", text, flags=re.S)
    md = markdown.Markdown(extensions=["fenced_code", "tables", "sane_lists", "codehilite", "toc"],
                           extension_configs={"codehilite": {"guess_lang": False, "css_class": "hl"},
                                              "toc": {"slugify": slugify, "toc_depth": "3-3"}})
    body = md.convert(text)
    body = re.sub(r'href="#([^"]+)"', fix_link, body)
    body = re.sub(r'<a href="(https?://[^"]+)"', r'<a href="\1" target="_blank" rel="noopener"', body)
    body = re.sub(r"<table>", '<div class="tbl"><table>', body).replace("</table>", "</table></div>")
    toc = [(t["id"], re.sub(r"<[^>]+>", "", html.unescape(t["name"]))) for t in md.toc_tokens]
    return body, toc

def plain(md_text):
    t = re.sub(r"```.*?```", " ", md_text, flags=re.S)
    t = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", t)
    t = re.sub(r"[*_`>#|]", "", t)
    return re.sub(r"\s+", " ", t).strip()

TEMPLATE = (TPL / "page.html").read_text(encoding="utf-8")

def nav_html(active):
    out = []
    for p, ss in PARTS:
        items = "".join(
            f'<li><a href="/{s}"{" aria-current=page" if s == active else ""}>{html.escape(by_slug[s]["title"])}</a></li>' for s in ss)
        open_ = " open" if (active in ss or active is None and p == PARTS[0][0]) else ""
        out.append(f'<details class="part"{open_}><summary>{p}</summary><ul>{items}</ul></details>')
    return "".join(out)

def page(title, desc, body, active=None, toc=None, extra_class=""):
    slug = active or ""
    toc_html = ""
    if toc:
        toc_html = '<nav class="otp" aria-label="On this page"><p>On this page</p><ul>' + "".join(
            f'<li><a href="#{i}">{html.escape(n)}</a></li>' for i, n in toc) + "</ul></nav>"
    return (TEMPLATE.replace("{{title}}", html.escape(title)).replace("{{desc}}", html.escape(desc))
            .replace("{{nav}}", nav_html(active)).replace("{{toc}}", toc_html)
            .replace("{{class}}", extra_class).replace("{{slug}}", slug).replace("{{body}}", body)
            .replace("{{mermaid}}", '<script type="module">import m from "https://cdn.jsdelivr.net/npm/mermaid@11.4.1/dist/mermaid.esm.min.mjs";m.initialize({startOnLoad:true,theme:document.documentElement.dataset.theme==="dark"?"dark":"neutral"});</script>' if 'class="mermaid"' in body else ""))

if OUT.exists():
    shutil.rmtree(OUT)
OUT.mkdir()
search = []
for i, s in enumerate(order):
    c = by_slug[s]
    body, toc = render(c["lines"])
    prev_ = by_slug[order[i - 1]] if i else None
    next_ = by_slug[order[i + 1]] if i + 1 < len(order) else None
    pager = '<nav class="pager">' + (
        f'<a class="prev" href="/{prev_["slug"]}"><small>Previous</small>{html.escape(prev_["title"])}</a>' if prev_ else "<span></span>") + (
        f'<a class="next" href="/{next_["slug"]}"><small>Next</small>{html.escape(next_["title"])}</a>' if next_ else "") + "</nav>"
    src_link = f'<a class="gh" href="https://github.com/ronit65/ai_system_design_build/blob/main/guide/README.md#{s}" target="_blank" rel="noopener">View on GitHub</a>'
    article = (f'<p class="crumb"><a href="/#parts">{part_of[s]}</a><span>Chapter {i + 1} of {len(order)}</span><span class="donechip" hidden>Completed</span></p>'
               f'<h1>{html.escape(c["title"])}</h1>{body}<div class="endrow"><button class="mark-done" type="button">Mark chapter as complete</button>{src_link}</div>{pager}')
    first = plain("\n".join(c["lines"]))[:155]
    (OUT / f"{s}.html").write_text(page(c["title"] + " · AI System Design", first, article, s, toc), encoding="utf-8")
    search.append({"t": c["title"], "u": f"/{s}", "p": part_of[s], "x": plain("\n".join(c["lines"]))[:600].lower()})
    for aid, name in toc:
        search.append({"t": name, "u": f"/{s}#{aid}", "p": c["title"], "x": ""})

# ---- home page ----
home = (TPL / "home.html").read_text(encoding="utf-8")
route = "".join(
    f'<li><a href="/{ss[0]}"><b>{p}</b><span>{PART_BLURB[p]}</span><i>{len(ss)} chapter{"s" if len(ss) > 1 else ""}</i></a></li>'
    for p, ss in PARTS)
parts = "".join(
    f'<section class="pcard"><h3>{p}</h3><ul>' + "".join(f'<li><a href="/{s}">{html.escape(by_slug[s]["title"])}</a></li>' for s in ss) + "</ul></section>"
    for p, ss in PARTS)
n_sections = sum(len(render(by_slug[s]["lines"])[1]) for s in order)
home = (home.replace("{{route}}", route).replace("{{parts}}", parts).replace("{{chapters}}", str(len(order)))
        .replace("{{sections}}", str(n_sections)).replace("{{first}}", order[0]))
(OUT / "index.html").write_text(page("AI System Design · The complete guide",
     "Learn AI System Design step by step: LLM inference, KV cache, RAG, vector databases, AI agents, MCP, guardrails, evaluation and interview framework.",
     home, None, None, "home"), encoding="utf-8")

# 404
(OUT / "404.html").write_text(page("Not found · AI System Design", "Page not found",
     '<h1>Page not found</h1><p>That page does not exist. Try the search above or go back to the <a href="/">home page</a>.</p>'), encoding="utf-8")

# assets
(OUT / "assets").mkdir()
for f in ["style.css", "app.js", "progress.js"]:
    shutil.copy(TPL / f, OUT / "assets" / f)
from pygments.formatters import HtmlFormatter
(OUT / "assets" / "hl.css").write_text(
    HtmlFormatter(style="friendly").get_style_defs(".hl") + "\n" + HtmlFormatter(style="github-dark").get_style_defs("[data-theme=dark] .hl"),
    encoding="utf-8")
chapters_js = [{"s": s, "t": by_slug[s]["title"], "p": part_of[s]} for s in order]
(OUT / "assets" / "search.js").write_text("window.SEARCH=" + json.dumps(search, separators=(",", ":")) + ";\nwindow.CHAPTERS="
    + json.dumps(chapters_js, separators=(",", ":")) + ";\nwindow.PARTS=" + json.dumps([p for p, _ in PARTS]) + ";", encoding="utf-8")
cfg_file = TPL / "firebase-config.json"
cfg = json.loads(cfg_file.read_text()) if cfg_file.exists() else None
(OUT / "assets" / "firebase-config.js").write_text("window.FIREBASE_CONFIG=" + json.dumps(cfg) + ";\n", encoding="utf-8")
print("firebase:", "configured" if cfg else "not configured (local-only progress)")
(OUT / "favicon.svg").write_text((TPL / "favicon.svg").read_text())
(OUT / "vercel.json").write_text(json.dumps({"cleanUrls": True, "trailingSlash": False}, indent=2))
urls = ["/"] + [f"/{s}" for s in order]
(OUT / "robots.txt").write_text("User-agent: *\nAllow: /\n")
print(f"built {len(order)} chapters, {n_sections} sections, {len(search)} search entries -> {OUT}")
