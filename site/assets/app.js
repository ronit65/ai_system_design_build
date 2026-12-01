{
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);

  // theme
  $(".theme").addEventListener("click", () => {
    const t = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = t;
    try { localStorage.setItem("theme", t); } catch (e) {}
    if ($(".mermaid")) location.reload();
  });

  // drawer
  const scrim = $(".scrim"), menu = $(".menu");
  const setNav = (open) => {
    document.body.classList.toggle("nav-open", open);
    scrim.hidden = !open;
    menu.setAttribute("aria-expanded", open);
  };
  menu.addEventListener("click", () => setNav(!document.body.classList.contains("nav-open")));
  scrim.addEventListener("click", () => setNav(false));
  const cur = $(".side [aria-current]");
  if (cur) { const sd = $(".side"); sd.scrollTop = cur.offsetTop - sd.clientHeight / 2; }

  // copy buttons
  document.querySelectorAll(".hl").forEach((box) => {
    const b = document.createElement("button");
    b.className = "copy"; b.type = "button"; b.textContent = "Copy";
    b.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(box.querySelector("pre").innerText); b.textContent = "Copied"; }
      catch (e) { b.textContent = "Select and copy"; }
      setTimeout(() => (b.textContent = "Copy"), 1500);
    });
    box.appendChild(b);
  });
  document.querySelectorAll(".doc pre:not(.mermaid)").forEach((p) => {
    if (p.parentElement.classList.contains("hl")) return;
    const w = document.createElement("div"); w.className = "hl";
    p.replaceWith(w); w.appendChild(p);
    const b = document.createElement("button");
    b.className = "copy"; b.type = "button"; b.textContent = "Copy";
    b.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(p.innerText); b.textContent = "Copied"; } catch (e) {}
      setTimeout(() => (b.textContent = "Copy"), 1500);
    });
    w.appendChild(b);
  });

  // on-this-page highlight
  const links = [...document.querySelectorAll(".otp a")];
  if (links.length && "IntersectionObserver" in window) {
    const map = new Map(links.map((a) => [decodeURIComponent(a.hash.slice(1)), a]));
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => {
        if (e.isIntersecting) { links.forEach((l) => l.classList.remove("on")); map.get(e.target.id)?.classList.add("on"); }
      });
    }, { rootMargin: "-70px 0px -70% 0px" });
    map.forEach((_, id) => { const h = document.getElementById(id); if (h) io.observe(h); });
  }

  // search
  const dlg = $(".search"), q = $("#q"), list = $("#results");
  let hits = [], sel = 0;
  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const draw = () => {
    if (!q.value.trim()) { list.innerHTML = '<li class="none">Type to search ' + (window.SEARCH || []).length + " chapters and topics.</li>"; return; }
    list.innerHTML = hits.length
      ? hits.map((h, i) => `<li${i === sel ? ' class="sel"' : ""}><a href="${h.u}">${esc(h.t)}<span>${esc(h.p)}</span></a></li>`).join("")
      : '<li class="none">No matches. Try a shorter word.</li>';
    list.querySelector(".sel")?.scrollIntoView({ block: "nearest" });
  };
  const run = () => {
    const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
    hits = (window.SEARCH || []).map((d) => {
      const t = d.t.toLowerCase(); let s = 0;
      for (const w of words) {
        if (t.startsWith(w)) s += 6; else if (t.includes(w)) s += 4;
        else if (d.p.toLowerCase().includes(w)) s += 1.5;
        else if (d.x.includes(w)) s += 1; else return 0;
      }
      return s ? [s, d] : 0;
    }).filter(Boolean).sort((a, b) => b[0] - a[0]).slice(0, 30).map((x) => x[1]);
    sel = 0; draw();
  };
  const open = () => { dlg.hidden = false; q.value = ""; run(); q.focus(); };
  const close = () => { dlg.hidden = true; };
  $(".search-btn").addEventListener("click", open);
  dlg.addEventListener("click", (e) => { if (e.target === dlg) close(); });
  q.addEventListener("input", run);
  q.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { sel = Math.min(sel + 1, hits.length - 1); draw(); e.preventDefault(); }
    if (e.key === "ArrowUp") { sel = Math.max(sel - 1, 0); draw(); e.preventDefault(); }
    if (e.key === "Enter" && hits[sel]) location.href = hits[sel].u;
  });
  list.addEventListener("click", (e) => { if (e.target.closest("a")) close(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { close(); setNav(false); }
    const typing = /INPUT|TEXTAREA/.test(document.activeElement.tagName);
    if (!typing && (e.key === "/" || ((e.metaKey || e.ctrlKey) && e.key === "k"))) { e.preventDefault(); open(); }
  });
}
