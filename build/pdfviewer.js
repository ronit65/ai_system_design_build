// In-page PDF reader for paper pages. PDFs stream from arXiv through the /pdf/:id rewrite in vercel.json.
{
  const PDFJS = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/";
  const box = document.querySelector(".reader");
  const openBtns = document.querySelectorAll("[data-open-reader]");
  if (box && openBtns.length) {
    const $ = (s) => box.querySelector(s);
    const id = box.dataset.arxiv;
    const pagesEl = $(".rd-pages"), status = $(".rd-status"), pageNo = $("#rd-page"), pageCount = $(".rd-count"), zoomLbl = $(".rd-zoom");
    let pdf = null, loading = null, zoom = 1, baseW = 0, current = 1, slots = [], io = null, lastFocus = null;

    const loadLib = () => window.pdfjsLib ? Promise.resolve() : new Promise((ok, bad) => {
      const s = document.createElement("script");
      s.src = PDFJS + "pdf.min.js"; s.onload = ok; s.onerror = () => bad(new Error("viewer library failed to load"));
      document.head.appendChild(s);
    });

    const setStatus = (msg, isError) => {
      status.hidden = !msg; status.classList.toggle("err", !!isError);
      status.innerHTML = "";
      if (!msg) return;
      const p = document.createElement("p"); p.textContent = msg; status.appendChild(p);
      if (isError) {
        const a = document.createElement("a");
        a.href = `https://arxiv.org/pdf/${id}`; a.target = "_blank"; a.rel = "noopener"; a.className = "pl primary"; a.textContent = "Open the PDF on arXiv";
        status.appendChild(a);
      }
    };

    async function load() {
      if (pdf) return;
      if (!loading) loading = (async () => {
        setStatus("Loading the paper…");
        await loadLib();
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.js";
        pdf = await window.pdfjsLib.getDocument({ url: `/pdf/${id}`, disableAutoFetch: false }).promise;
        const first = await pdf.getPage(1);
        baseW = first.getViewport({ scale: 1 }).width;
        const ratio = first.getViewport({ scale: 1 }).height / baseW;
        pageCount.textContent = `of ${pdf.numPages}`;
        pageNo.max = pdf.numPages;
        slots = [];
        pagesEl.innerHTML = "";
        for (let i = 1; i <= pdf.numPages; i++) {
          const d = document.createElement("div");
          d.className = "rd-pg"; d.dataset.n = i; d.style.aspectRatio = `1 / ${ratio}`;
          d.setAttribute("aria-label", `Page ${i}`);
          pagesEl.appendChild(d); slots.push(d);
        }
        setStatus("");
        layout(); observe();
      })().catch((e) => { loading = null; console.warn(e); setStatus("The paper could not be loaded here.", true); });
      return loading;
    }

    function width() { return Math.min(pagesEl.clientWidth - 32, 1000) * zoom; }
    function layout() {
      const w = width();
      slots.forEach((d) => { d.style.width = `${w}px`; d.dataset.done = ""; d.innerHTML = ""; });
      zoomLbl.textContent = `${Math.round(zoom * 100)}%`;
    }

    async function draw(d) {
      if (d.dataset.done) return;
      d.dataset.done = "1";
      const page = await pdf.getPage(+d.dataset.n);
      const w = width(), vp1 = page.getViewport({ scale: 1 });
      const scale = w / vp1.width, dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const vp = page.getViewport({ scale: scale * dpr });
      d.style.aspectRatio = `${vp1.width} / ${vp1.height}`;
      const c = document.createElement("canvas");
      c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
      await page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
      if (d.dataset.done) { d.innerHTML = ""; d.appendChild(c); }
    }

    function observe() {
      io?.disconnect();
      io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && draw(e.target)), { root: pagesEl, rootMargin: "800px 0px" });
      slots.forEach((d) => io.observe(d));
    }

    function track() {
      const mid = pagesEl.scrollTop + pagesEl.clientHeight / 3;
      let n = 1;
      for (const d of slots) { if (d.offsetTop <= mid) n = +d.dataset.n; else break; }
      if (n !== current) { current = n; pageNo.value = n; }
    }
    pagesEl.addEventListener("scroll", () => requestAnimationFrame(track), { passive: true });

    const go = (n) => {
      if (!slots.length) return;
      n = Math.max(1, Math.min(pdf.numPages, n | 0));
      slots[n - 1].scrollIntoView({ block: "start" }); current = n; pageNo.value = n;
    };
    const setZoom = (z) => {
      if (!pdf) return;
      const keep = current;
      zoom = Math.max(0.5, Math.min(3, Math.round(z * 100) / 100));
      layout(); observe(); go(keep);
    };

    $(".rd-prev").addEventListener("click", () => go(current - 1));
    $(".rd-next").addEventListener("click", () => go(current + 1));
    pageNo.addEventListener("change", () => go(+pageNo.value));
    $(".rd-in").addEventListener("click", () => setZoom(zoom + 0.25));
    $(".rd-out").addEventListener("click", () => setZoom(zoom - 0.25));
    $(".rd-fit").addEventListener("click", () => setZoom(1));
    let rt = null;
    window.addEventListener("resize", () => { if (!box.hidden && pdf) { clearTimeout(rt); rt = setTimeout(() => setZoom(zoom), 200); } });

    const open = () => {
      lastFocus = document.activeElement;
      box.hidden = false; document.body.classList.add("reading");
      if (location.hash !== "#read") history.replaceState(null, "", "#read");
      $(".rd-close").focus();
      load().then(() => pdf && (layout(), observe(), go(current)));
    };
    const close = () => {
      box.hidden = true; document.body.classList.remove("reading");
      if (location.hash === "#read") history.replaceState(null, "", location.pathname);
      lastFocus?.focus?.();
    };
    openBtns.forEach((b) => b.addEventListener("click", (e) => { e.preventDefault(); open(); }));
    $(".rd-close").addEventListener("click", close);
    document.addEventListener("keydown", (e) => {
      if (box.hidden || /INPUT/.test(document.activeElement.tagName)) return;
      if (e.key === "Escape") { e.stopPropagation(); close(); }
      else if (e.key === "ArrowRight" || e.key === "PageDown") { go(current + 1); e.preventDefault(); }
      else if (e.key === "ArrowLeft" || e.key === "PageUp") { go(current - 1); e.preventDefault(); }
      else if (e.key === "+" || e.key === "=") setZoom(zoom + 0.25);
      else if (e.key === "-") setZoom(zoom - 0.25);
    }, true);
    if (location.hash === "#read") open();
    window.addEventListener("hashchange", () => { if (location.hash === "#read" && box.hidden) open(); });
  }
}
