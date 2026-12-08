# AI System Design: website edition

A searchable, multi-page website built from the open-source
[AI System Design](https://github.com/amitshekhariitbhu/ai-system-design) guide
by Amit Shekhar ([Outcome School](https://outcomeschool.com)).

**Live site:** https://ai-system-design-phi.vercel.app

- 53 chapters grouped into 12 parts, one page each, with previous/next navigation
- Search across every chapter and topic (`/` or `Ctrl/⌘ + K`)
- Light and dark mode, "On this page" navigation, copyable code blocks
- Works on phones (slide-out chapter menu, scrollable tables and code)
- Plain static HTML, CSS and JS: no framework, no runtime build

## Research papers

`papers/papers.md` holds summaries of 12 foundational papers (Transformer, BERT, GPT-3, scaling laws,
Chinchilla, InstructGPT, chain-of-thought, RAG, LoRA, LLaMA, FlashAttention, DPO). Each `##` section is
one paper, with its metadata (short name, year, venue, authors, arXiv id, one-line idea) in an HTML
comment under the heading. The build turns them into `/papers` (timeline and cards) and one page per
paper, sorted by arXiv date. Links like `[KV Cache](#kv-cache)` point to the matching guide section.

Each paper page has a built-in reader (**Read the paper here**). It renders the PDF with PDF.js,
streaming it from arXiv through the `/pdf/:id` rewrite in `vercel.json`, so no PDFs are stored in
this repo. The reader also opens from a link ending in `#read`, e.g. `/paper-lora#read`.

To add a paper, copy an existing section, fill in the metadata and text, and rebuild.

## Progress tracker and Google sign-in

Every chapter has a **Mark chapter as complete** button. The home page shows overall and per-part
progress and a "Continue" link to where you left off; the sidebar shows checkmarks and counts.

- Without signing in, progress is saved in the browser (localStorage).
- With Google sign-in (Firebase Authentication), progress is stored in Firestore at `users/{uid}`
  and syncs across devices. Progress made before signing in is merged into the account.

Sign-in appears only when `build/firebase-config.json` exists (copy
`build/firebase-config.example.json`). The Firebase web config is public by design; access is
protected by the rules in `firestore.rules`, which let each user read and write only their own document.

## Layout

| Path | What it is |
| --- | --- |
| `guide/README.md` | The guide's Markdown source, copied from the upstream repo |
| `papers/papers.md` | Research paper summaries (source for `/papers`) |
| `build/build.py` | Generator: splits the guide into chapters and renders the site |
| `build/page.html`, `build/home.html` | Page templates |
| `build/style.css`, `build/app.js` | Site styles and behaviour (theme, search, menu) |
| `site/` | The generated website (committed, served as-is by Vercel) |
| `build/pdfviewer.js` | In-page PDF reader for paper pages |
| `build/progress.js` | Progress tracker, Google sign-in and Firestore sync |
| `firestore.rules` | Firestore security rules for the progress data |
| `vercel.json` | Tells Vercel to serve `site/` with clean URLs |

## Build

```bash
pip install -r requirements.txt
```

```bash
python3 build/build.py
```

Preview locally:

```bash
npx serve site
```

## Updating from the upstream guide

```bash
curl -fsSL https://raw.githubusercontent.com/amitshekhariitbhu/ai-system-design/main/README.md -o guide/README.md
```

Then run `python3 build/build.py` and commit both `guide/` and `site/`.
If upstream adds a new `##` chapter, add its slug to `PARTS` in `build/build.py`;
the build prints any chapter it could not place.

## Deploy

Connect this repository to a Vercel project and every push to `main` deploys `site/`.
Or deploy from the command line:

```bash
cd site && vercel deploy --prod
```

## Credit and license

The guide's content is © 2026 Outcome School, written by Amit Shekhar, and licensed under the
[Apache License 2.0](LICENSE). This is an unofficial web edition; the original lives at
https://github.com/amitshekhariitbhu/ai-system-design. The website code in `build/` is released
under the same license.
