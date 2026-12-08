// Reading progress: works in the browser for guests, syncs to Firestore after Google sign-in.
const FB_VERSION = "10.14.1";
const GUEST_KEY = "asd-progress";
const UID_KEY = "asd-uid";
const CH = window.CHAPTERS || [];
const PARTS = window.PARTS || [];
const SLUGS = new Set(CH.map((c) => c.s));
const here = document.body.dataset.slug || "";
const $ = (s, el = document) => el.querySelector(s);

const load = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const drop = (k) => { try { localStorage.removeItem(k); } catch (e) {} };
const clean = (s) => ({ done: Object.fromEntries(Object.entries(s?.done || {}).filter(([k]) => SLUGS.has(k))), last: SLUGS.has(s?.last) ? s.last : null });

let fb = null;          // firebase handles once loaded
let user = null;        // signed-in user
let authKnown = false;  // has firebase reported the auth state yet
let lastUid = load(UID_KEY);
let state = clean((lastUid && load(`${GUEST_KEY}:${lastUid}`)) || load(GUEST_KEY));

// Before Firebase reports who is signed in, keep using the last signed-in user's slot,
// so their progress never leaks into the guest slot.
const localKey = () => (user ? `${GUEST_KEY}:${user.uid}` : !authKnown && lastUid ? `${GUEST_KEY}:${lastUid}` : GUEST_KEY);
// Firestore usage is kept low on purpose:
//  - the account document is read at most once per SYNC_TTL per browser (not on every page),
//  - "where you left off" is kept in this browser only,
//  - writes happen only when a chapter or paper is marked or unmarked, and touch just that one entry,
//    so two devices never overwrite each other's progress.
const SYNC_TTL = 30 * 60 * 1000;
const stampKey = (uid) => `asd-synced:${uid}`;
const saveLocal = () => save(localKey(), state);
const syncFailed = (e) => { console.warn("Progress sync failed", e); toast("Could not save progress to your account. It is kept in this browser."); };

function toast(msg) {
  let t = $(".toast");
  if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
  t.textContent = msg; t.hidden = false;
  clearTimeout(t._h); t._h = setTimeout(() => (t.hidden = true), 3500);
}

// ---------- rendering ----------
function renderSidebar() {
  document.querySelectorAll(".side .part").forEach((part) => {
    const links = [...part.querySelectorAll("li a")];
    let n = 0;
    links.forEach((a) => { const d = !!state.done[a.getAttribute("href").slice(1)]; a.classList.toggle("done", d); n += d; });
    const sum = part.querySelector("summary");
    let c = sum.querySelector(".cnt");
    if (!c) { c = document.createElement("span"); c.className = "cnt"; sum.appendChild(c); }
    c.textContent = n ? `${n}/${links.length}` : "";
    c.classList.toggle("all", n === links.length);
  });
}

function renderChapter() {
  const btn = $(".mark-done");
  if (!btn) return;
  const d = !!state.done[here];
  btn.classList.toggle("is-done", d);
  btn.setAttribute("aria-pressed", d);
  btn.textContent = d ? btn.dataset.done || "Completed. Mark as not done" : btn.dataset.todo || "Mark chapter as complete";
  const chip = $(".donechip");
  if (chip) chip.hidden = !d;
}

function renderHome() {
  const box = $("#progress");
  if (!box) return;
  const total = CH.length, n = CH.filter((c) => state.done[c.s]).length;
  const pct = total ? Math.round((n / total) * 100) : 0;
  $("#prog-pct").textContent = `${pct}%`;
  $("#prog-count").textContent = `${n} of ${total} chapters and papers`;
  $("#prog-bar").style.width = `${pct}%`;
  $(".bar", box).setAttribute("aria-valuenow", pct);

  const next = (state.last && !state.done[state.last] && state.last) || CH.find((c) => !state.done[c.s])?.s;
  const cont = $("#prog-continue");
  if (n === total && total) { cont.textContent = "Review the quick summary"; cont.href = "/quick-summary"; }
  else if (next) {
    const t = CH.find((c) => c.s === next).t;
    cont.textContent = n || state.last ? `Continue: ${t}` : "Start reading";
    cont.href = `/${next}`;
  }

  const note = $("#prog-note"), sin = $("#prog-signin");
  if (user) note.textContent = `Signed in as ${user.displayName || user.email}. Your progress is saved to your account and syncs across devices.`;
  else if (fb) note.textContent = "Mark chapters complete as you finish them. Sign in with Google to keep your progress on every device.";
  else note.textContent = "Mark chapters complete as you finish them. Your progress is saved in this browser.";
  sin.hidden = !fb || !!user || !authKnown;

  $("#prog-parts").innerHTML = PARTS.map((p) => {
    const cs = CH.filter((c) => c.p === p), k = cs.filter((c) => state.done[c.s]).length;
    const go = (cs.find((c) => !state.done[c.s]) || cs[0]).s;
    return `<li class="${k === cs.length ? "all" : ""}"><a href="/${go}"><span class="pn">${p}</span><span class="pb"><i style="width:${(k / cs.length) * 100}%"></i></span><span class="pc">${k}/${cs.length}</span></a></li>`;
  }).join("");
}

function renderAccount() {
  const box = $(".acct");
  if (!box) return;
  box.hidden = !fb || !authKnown;
  if (box.hidden) return;
  box.innerHTML = "";
  if (!user) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "signin";
    b.innerHTML = '<svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.6 28.6A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.6l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.7l8-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.2-13.4-9.9l-8 6.1C6.6 42.6 14.6 48 24 48z"/></svg><span>Sign in</span>';
    b.addEventListener("click", signIn);
    box.appendChild(b);
    return;
  }
  const av = document.createElement("button");
  av.type = "button"; av.className = "avatar"; av.setAttribute("aria-haspopup", "menu"); av.setAttribute("aria-expanded", "false");
  av.setAttribute("aria-label", "Account menu");
  if (user.photoURL) { const img = document.createElement("img"); img.src = user.photoURL; img.alt = ""; img.referrerPolicy = "no-referrer"; av.appendChild(img); }
  else av.textContent = (user.displayName || user.email || "?").trim()[0].toUpperCase();
  const menu = document.createElement("div");
  menu.className = "acct-menu"; menu.hidden = true; menu.setAttribute("role", "menu");
  const name = document.createElement("b"); name.textContent = user.displayName || "Signed in";
  const mail = document.createElement("span"); mail.textContent = user.email || "";
  const n = CH.filter((c) => state.done[c.s]).length;
  const prog = document.createElement("a"); prog.href = "/#progress"; prog.textContent = `Your progress (${n}/${CH.length})`; prog.setAttribute("role", "menuitem");
  const out = document.createElement("button"); out.type = "button"; out.textContent = "Sign out"; out.setAttribute("role", "menuitem");
  out.addEventListener("click", () => fb.signOut());
  menu.append(name, mail, prog, out);
  av.addEventListener("click", (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; av.setAttribute("aria-expanded", !menu.hidden); });
  document.addEventListener("click", (e) => { if (!box.contains(e.target)) { menu.hidden = true; av.setAttribute("aria-expanded", "false"); } });
  box.append(av, menu);
}

function renderPaperMarks() {
  document.querySelectorAll(".timeline a[data-slug], .paper-card a[data-slug]").forEach((a) => a.classList.toggle("done", !!state.done[a.dataset.slug]));
}

function render() { renderSidebar(); renderChapter(); renderHome(); renderAccount(); renderPaperMarks(); }

// ---------- actions ----------
$(".mark-done")?.addEventListener("click", () => {
  const nowDone = !state.done[here];
  if (nowDone) state.done[here] = Date.now();
  else delete state.done[here];
  saveLocal(); render();
  if (user && fb) (nowDone ? fb.mark(user.uid, here, state.done[here]) : fb.unmark(user.uid, here)).catch(syncFailed);
  if (state.done[here] && !user && fb && CH.filter((c) => state.done[c.s]).length === 1) toast("Saved in this browser. Sign in with Google to keep it on every device.");
});
$("#prog-signin")?.addEventListener("click", signIn);

async function signIn() {
  if (!fb) return;
  try { await fb.signIn(); }
  catch (e) {
    if (e?.code === "auth/popup-closed-by-user" || e?.code === "auth/cancelled-popup-request") return;
    if (e?.code === "auth/popup-blocked") { toast("Your browser blocked the sign-in window. Allow pop-ups for this site and try again."); return; }
    if (e?.code === "auth/unauthorized-domain") { toast("Sign-in is not enabled for this domain yet."); return; }
    console.warn(e); toast("Sign-in failed. Please try again.");
  }
}

if (SLUGS.has(here) && state.last !== here) { state.last = here; saveLocal(); }
render();

// ---------- firebase ----------
const cfg = window.FIREBASE_CONFIG;
if (cfg && cfg.apiKey) {
  try {
    const base = `https://www.gstatic.com/firebasejs/${FB_VERSION}/`;
    const [{ initializeApp }, A, F] = await Promise.all([
      import(base + "firebase-app.js"), import(base + "firebase-auth.js"), import(base + "firebase-firestore.js"),
    ]);
    const app = initializeApp(cfg);
    const auth = A.getAuth(app);
    const db = F.getFirestore(app);
    const provider = new A.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    const ref = (uid) => F.doc(db, "users", uid);
    fb = {
      read: (uid) => F.getDoc(ref(uid)),
      // one entry at a time; merge:true deep-merges the done map instead of replacing it
      mark: (uid, slug, ts) => F.setDoc(ref(uid), { done: { [slug]: ts }, updatedAt: F.serverTimestamp() }, { merge: true }),
      unmark: (uid, slug) => F.setDoc(ref(uid), { done: { [slug]: F.deleteField() }, updatedAt: F.serverTimestamp() }, { merge: true }),
      mergeMany: (uid, done) => F.setDoc(ref(uid), { done, updatedAt: F.serverTimestamp() }, { merge: true }),
      signIn: () => A.signInWithPopup(auth, provider),
      signOut: () => A.signOut(auth),
    };
    A.onAuthStateChanged(auth, async (u) => {
      authKnown = true;
      if (!u) {
        if (user) { toast("Signed out."); drop(stampKey(user.uid)); }
        user = null; drop(UID_KEY);
        state = clean(load(GUEST_KEY));
        if (SLUGS.has(here)) { state.last = here; saveLocal(); }
        render(); return;
      }
      const wasGuest = !user;
      user = u; save(UID_KEY, u.uid);
      const cached = clean(load(`${GUEST_KEY}:${u.uid}`));
      const guest = clean(load(GUEST_KEY));
      const guestDone = Object.keys(guest.done);
      state = { done: cached.done, last: SLUGS.has(here) ? here : cached.last || guest.last };
      saveLocal(); render();
      const fresh = Date.now() - (load(stampKey(u.uid)) || 0) < SYNC_TTL;
      if (fresh && !guestDone.length) return;   // recent copy is good enough: no read, no write
      try {
        const snap = await fb.read(u.uid);
        const remote = clean(snap.exists() ? snap.data() : null);
        const toAdd = Object.fromEntries(guestDone.filter((k) => !remote.done[k]).map((k) => [k, guest.done[k]]));
        state = { done: { ...remote.done, ...toAdd }, last: state.last || remote.last };
        if (Object.keys(toAdd).length) await fb.mergeMany(u.uid, toAdd);
        drop(GUEST_KEY);
        save(stampKey(u.uid), Date.now());
        saveLocal();
        if (wasGuest && Object.keys(toAdd).length) toast("Your progress from this browser is now saved to your account.");
      } catch (e) {
        console.warn("Could not load progress", e);
        toast("Could not load your saved progress. Showing progress from this browser.");
      }
      render();
    });
  } catch (e) {
    console.warn("Firebase failed to load; progress stays in this browser.", e);
    fb = null; render();
  }
}
