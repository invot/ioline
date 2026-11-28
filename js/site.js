/* ioline site script. No build step: Cloudflare Pages serves this file as is. */

/* ---------------------------------------------------------------------------
   DONATIONS
   venmo:  Venmo username, without the @. Links open Venmo with the amount
           and a note ("ioline: voxline") filled in.
   plugin / suite: Stripe Payment Links for card payments. In Stripe:
           Payment Links > New > "Customers choose what to pay", one link with
           a suggested $2 (per plugin) and one with a suggested $15 (suite).
   Leave any of these empty to turn that method off. With one method set,
   "Chip in" goes straight to it; with both, it asks which.
--------------------------------------------------------------------------- */
const DONATE = {
  venmo: "invot",
  plugin: "",   // e.g. "https://donate.stripe.com/xxxxxxxx"   suggested $2
  suite: "",    // e.g. "https://donate.stripe.com/yyyyyyyy"   suggested $15
};

(() => {
  const NAMES = { voxline: "voxline", humline: "humline", sightline: "sightline", breathline: "breathline", timeline: "timeline", glitchline: "glitchline", suite: "the whole suite" };
  const amountFor = (key) => (key === "suite" ? 15 : 2);

  /* Every way to pay for one plugin (or the suite). Each payment is tagged
     with what it was for: the Venmo note, and Stripe's client_reference_id. */
  function methods(key) {
    const out = [];
    if (DONATE.venmo) {
      const u = new URL("https://venmo.com/" + encodeURIComponent(DONATE.venmo.replace(/^@/, "")));
      u.searchParams.set("txn", "pay");
      u.searchParams.set("amount", String(amountFor(key)));
      u.searchParams.set("note", "ioline: " + (key === "suite" ? "whole suite" : key));
      out.push({ id: "venmo", url: u.toString() });
    }
    const base = key === "suite" ? DONATE.suite : DONATE.plugin;
    if (base) {
      try {
        const u = new URL(base);
        u.searchParams.set("client_reference_id", key);
        out.push({ id: "card", url: u.toString() });
      } catch { /* not a URL: leave card off */ }
    }
    return out;
  }

  /* Point a "Chip in" link at the only method, or at the chooser when there are two. */
  const pay = document.getElementById("pay");
  function wireDonate(a, key) {
    const m = methods(key);
    if (!m.length) { a.hidden = true; return false; }
    a.hidden = false;
    a.dataset.donate = key;
    if (m.length === 1) {
      a.href = m[0].url;
      a.target = "_blank";
      a.rel = "noopener";
    } else {
      a.href = "#pay";
      a.removeAttribute("target");
    }
    return true;
  }
  function openPay(key) {
    const m = Object.fromEntries(methods(key).map((x) => [x.id, x.url]));
    pay.querySelector(".pay-amount").textContent = "$" + amountFor(key);
    pay.querySelector(".pay-for").textContent = "for " + NAMES[key];
    pay.querySelector(".pay-venmo-amount").textContent = "$" + amountFor(key);
    pay.querySelector(".pay-handle").textContent = "@" + DONATE.venmo.replace(/^@/, "");
    for (const id of ["venmo", "card"]) {
      const opt = pay.querySelector(`[data-method="${id}"]`);
      opt.hidden = !m[id];
      if (m[id]) opt.href = m[id];
    }
    pay.showModal();
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-donate]");
    if (a && a.getAttribute("href") === "#pay") { e.preventDefault(); openPay(a.dataset.donate); return; }
    if (e.target.closest("[data-method]")) setTimeout(() => pay.close(), 0);
  });
  pay.addEventListener("click", (e) => { if (e.target === pay) pay.close(); });

  /* ---------- knobs: the arc, body and pointer from the plugins ---------- */
  const ARC = "M20.3 79.7 A42 42 0 1 1 79.7 79.7";
  function drawKnob(el) {
    const v = Math.max(0, Math.min(1, parseFloat(el.dataset.value) || 0));
    const a = (-135 + 270 * v) * Math.PI / 180;
    const p = (r) => [50 + r * Math.sin(a), 50 - r * Math.cos(a)].map((n) => n.toFixed(2));
    const [x1, y1] = p(19), [x2, y2] = p(28);
    el.innerHTML =
      `<svg viewBox="0 0 100 100" aria-hidden="true">
        <path class="k-track" d="${ARC}" fill="none" stroke-width="6" stroke-linecap="round"/>
        <path class="k-arc" d="${ARC}" fill="none" stroke-width="6" stroke-linecap="round" pathLength="100" stroke-dasharray="${(v * 100).toFixed(1)} 200"/>
        <circle class="k-body" cx="50" cy="50" r="32" stroke-width="2"/>
        <line class="k-ptr" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="3" stroke-linecap="round"/>
        <text class="k-text" x="50" y="51" text-anchor="middle" dominant-baseline="middle">${el.dataset.text || ""}</text>
      </svg>`;
  }
  document.querySelectorAll(".knob").forEach(drawKnob);

  /* ---------- glitchline placeholder: a line that won't sit still ---------- */
  const canvas = document.getElementById("glitch");
  const ctx = canvas && canvas.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let raf = 0, last = 0, seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  function drawGlitch(t) {
    if (!ctx) return;
    const W = canvas.width, H = canvas.height, mid = H / 2;
    ctx.fillStyle = "#141416";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#1f1f23";
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += W / 12) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += H / 8) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    seed = 1 + Math.floor(t / 140);
    const segs = 18;
    const sw = (W - 160) / segs;
    ctx.lineCap = "round";
    for (let i = 0; i < segs; i++) {
      const x = 80 + i * sw;
      const jump = rnd() < 0.42 ? (rnd() - 0.5) * 220 : 0;
      const y = mid + jump;
      ctx.strokeStyle = "#4fd8c8";
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + sw, y); ctx.stroke();
      if (jump && rnd() < 0.5) {
        ctx.strokeStyle = "rgba(255,138,155,.7)";
        ctx.lineWidth = 5;
        const off = (rnd() - 0.5) * 60;
        ctx.beginPath(); ctx.moveTo(x + 14, y + off + 26); ctx.lineTo(x + sw + 14, y + off + 26); ctx.stroke();
      }
      if (rnd() < 0.12) {
        ctx.fillStyle = "rgba(243,227,166,.16)";
        ctx.fillRect(x, mid - 200 + rnd() * 400, sw * (1 + rnd() * 3), 6 + rnd() * 24);
      }
    }
    ctx.fillStyle = "#8c8c94";
    ctx.font = "700 22px Verdana, sans-serif";
    ctx.fillText("GLITCHLINE  ·  NOT YET", 80, H - 56);
  }
  function loop(t) {
    if (t - last > 140) { drawGlitch(t); last = t; }
    raf = requestAnimationFrame(loop);
  }
  function startGlitch() {
    if (!ctx) return;
    if (still) { drawGlitch(0); return; }
    if (!raf) raf = requestAnimationFrame(loop);
  }
  function stopGlitch() { cancelAnimationFrame(raf); raf = 0; }

  /* ---------- tiles select a stage, like voxline's chain ---------- */
  const tabs = [...document.querySelectorAll('.tile[role="tab"]')];
  const panels = tabs.map((t) => document.getElementById(t.getAttribute("aria-controls")));

  function select(id, { focus = false, push = true } = {}) {
    const i = tabs.findIndex((t) => t.dataset.plugin === id);
    if (i < 0) return false;
    tabs.forEach((t, j) => {
      const on = j === i;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      panels[j].hidden = !on;
    });
    if (focus) tabs[i].focus();
    if (push) history.replaceState(null, "", "#" + id);
    if (id === "glitchline") startGlitch(); else stopGlitch();
    return true;
  }

  tabs.forEach((t, i) => {
    t.addEventListener("click", () => {
      select(t.dataset.plugin);
      // On a phone the tiles fill the screen, so bring the opened stage into view.
      if (matchMedia("(max-width: 900px)").matches)
        panels[i].scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
    });
    t.addEventListener("keydown", (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      let next = null;
      if (step) next = (i + step + tabs.length) % tabs.length;
      if (e.key === "Home") next = 0;
      if (e.key === "End") next = tabs.length - 1;
      if (next !== null) { e.preventDefault(); select(tabs[next].dataset.plugin, { focus: true }); }
    });
  });

  const toPlugins = (behavior) => document.getElementById("plugins").scrollIntoView({ block: "start", behavior });
  function fromHash() {
    const id = location.hash.slice(1);
    if (select(id, { push: false })) { toPlugins(still ? "auto" : "smooth"); return true; }
    return false;
  }
  // A link straight to a plugin (ioline…/#humline) opens it and jumps to the chain.
  // The jump waits for load and skips smooth scrolling, which page load would cut short.
  if (select(location.hash.slice(1), { push: false })) {
    const jump = () => toPlugins("instant");
    if (document.readyState === "complete") jump(); else window.addEventListener("load", jump, { once: true });
  } else {
    select("voxline", { push: false });
  }
  window.addEventListener("hashchange", fromHash);

  /* ---------- screenshot thumbnails ---------- */
  document.querySelectorAll(".shot").forEach((shot) => {
    const img = shot.querySelector(".shot-frame img");
    const cap = shot.querySelector("figcaption");
    shot.querySelectorAll(".thumbs button").forEach((b, _, all) => {
      b.addEventListener("click", () => {
        all.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        img.src = b.dataset.src;
        img.alt = b.dataset.alt;
        cap.innerHTML = b.dataset.cap;
      });
    });
  });

  /* ---------- donate buttons appear once a method is configured ---------- */
  document.querySelectorAll("a[data-donate]").forEach((a) => wireDonate(a, a.dataset.donate));
  const hasCard = Boolean(DONATE.plugin || DONATE.suite);
  document.querySelectorAll('[data-when="card"]').forEach((el) => (el.hidden = !hasCard));

  /* ---------- after a download: a gentle nudge, never a gate ---------- */
  const toast = document.querySelector(".toast");
  let toastTimer;
  function showToast(key) {
    if (!wireDonate(toast.querySelector(".donate"), key)) return;
    const color = getComputedStyle(document.getElementById(key) || document.body).getPropertyValue("--c");
    toast.style.setProperty("--c", color || "var(--teal)");
    toast.querySelector(".toast-msg").textContent =
      `Downloading ${NAMES[key]}. If it earns a spot in your sessions, a $2 donation keeps the next one coming.`;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast.hidden = true), 14000);
  }
  toast.querySelector("[data-dismiss]").addEventListener("click", () => (toast.hidden = true));
  toast.querySelector(".donate").addEventListener("click", () => (toast.hidden = true));
  document.querySelectorAll("[data-download]").forEach((a) =>
    a.addEventListener("click", () => showToast(a.dataset.download)));
})();
