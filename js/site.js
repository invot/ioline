/* ioline site script. No build step: Cloudflare Pages serves this file as is. */

/* Keep the header clear at the top, including after back/forward restoration. */
(() => {
  const header = document.querySelector(".bar");
  if (!header) return;
  const updateHeader = () => header.classList.toggle("is-scrolled", window.scrollY > 8);
  updateHeader();
  window.addEventListener("scroll", updateHeader, { passive: true });
  window.addEventListener("pageshow", updateHeader);
})();

/* ---------------------------------------------------------------------------
   DONATIONS
   venmo:  Venmo username, without the @. Links open Venmo with the amount
           and a note ("ioline: voxline") filled in.
   plugin / suite: Stripe Payment Links for card payments. In Stripe:
           Payment Links > New > "Customers choose what to pay", one link with
           a suggested $2 (per plugin) and one with a suggested $10 (suite).
   Leave any of these empty to turn that method off. With one method set,
   "Chip in" goes straight to it; with both, it asks which.
--------------------------------------------------------------------------- */
const DONATE = {
  venmo: "invot",
  plugin: "",   // e.g. "https://donate.stripe.com/xxxxxxxx"   suggested $2
  suite: "",    // e.g. "https://donate.stripe.com/yyyyyyyy"   suggested $10
};

(() => {
  const NAMES = { voxline: "voxline", humline: "humline", sightline: "sightline", breathline: "breathline", timeline: "timeline", glitchline: "glitchline", pitchline: "pitchline", verline: "verline", suite: "ioline suite" };
  const amountFor = (key) => (key === "suite" ? 10 : 2);

  /* Every way to pay for one plugin (or the suite). Each payment is tagged
     with what it was for: the Venmo note, and Stripe's client_reference_id. */
  function methods(key) {
    const out = [];
    if (DONATE.venmo) {
      const u = new URL("https://venmo.com/" + encodeURIComponent(DONATE.venmo.replace(/^@/, "")));
      u.searchParams.set("txn", "pay");
      u.searchParams.set("amount", String(amountFor(key)));
      u.searchParams.set("note", "ioline: " + (key === "suite" ? "ioline suite" : key));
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

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // The hero wave morphs and its highlight sweeps through SMIL, which CSS's
  // reduced-motion rules cannot switch off.
  if (still) document.querySelector(".signal-art")?.pauseAnimations();

  /* ---------- tiles select a stage, like voxline's chain ---------- */
  const tabs = [...document.querySelectorAll('.tile[role="tab"]')];
  const panels = tabs.map((t) => document.getElementById(t.getAttribute("aria-controls")));
  // Clear the fade once it finishes, so the next swap can replay it.
  panels.forEach((p) => p.addEventListener("animationend", (e) => {
    if (e.target === p) p.classList.remove("entering");
  }));

  function select(id, { focus = false, push = true } = {}) {
    const i = tabs.findIndex((t) => t.dataset.plugin === id);
    if (i < 0) return false;
    const swapped = panels[i].hidden;
    tabs.forEach((t, j) => {
      const on = j === i;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      panels[j].hidden = !on;
    });
    // Fade and slide the stage in whenever another tile is picked. Reading the
    // width restarts the animation, which page load would otherwise skip.
    if (swapped && !still) {
      const panel = panels[i];
      panel.classList.remove("entering");
      void panel.offsetWidth;
      panel.classList.add("entering");
    }
    if (focus) tabs[i].focus();
    if (push) history.replaceState(null, "", "#" + id);
    return true;
  }

  tabs.forEach((t, i) => {
    t.addEventListener("click", () => {
      select(t.dataset.plugin);
      // On a phone the tiles are an accordion, so bring the opened tab into view.
      if (matchMedia("(max-width: 900px)").matches)
        t.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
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

  function pluginHashTarget() {
    const fragment = location.hash.slice(1);
    const downloadTarget = document.getElementById(fragment);
    if (downloadTarget?.classList.contains("plugin-downloads")) {
      select(downloadTarget.closest(".stage").id, { push: false });
      return downloadTarget;
    }
    if (!select(fragment, { push: false })) return null;
    // On phones the accordion opens under its own tab.
    return matchMedia("(max-width: 900px)").matches
      ? document.getElementById("tab-" + fragment)
      : document.getElementById("plugins");
  }
  function jumpToPlugin(target, behavior) {
    if (target.classList.contains("plugin-downloads")) target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start", behavior });
  }
  const initialHash = location.hash;
  const initialTarget = pluginHashTarget();
  if (initialTarget) {
    // Wait for load to keep late layout shifts from moving the target.
    const jump = () => {
      if (location.hash === initialHash) jumpToPlugin(initialTarget, "instant");
    };
    if (document.readyState === "complete") jump(); else window.addEventListener("load", jump, { once: true });
  } else {
    select("breathline", { push: false });
  }
  window.addEventListener("hashchange", () => {
    const target = pluginHashTarget();
    if (target) jumpToPlugin(target, still ? "auto" : "smooth");
  });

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
    toast.style.setProperty("--c", color || "var(--suite)");
    toast.querySelector(".toast-msg").textContent =
      `Downloading ${NAMES[key]}. If it earns a spot in your sessions, a $${amountFor(key)} donation keeps the next one coming.`;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast.hidden = true), 14000);
  }
  toast.querySelector("[data-dismiss]").addEventListener("click", () => (toast.hidden = true));
  toast.querySelector(".donate").addEventListener("click", () => (toast.hidden = true));
  document.querySelectorAll("[data-download]").forEach((a) =>
    a.addEventListener("click", () => showToast(a.dataset.download)));
})();
