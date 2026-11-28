/* The hero tunnel: a cuboid warptunnel behind the hero copy.
   Rings of alternating quads stream toward the camera, after the idea in
   Niklas Knaack's warptunnel pen, redrawn on a 2D canvas. It is driven by a
   fake track rather than by audio, so it moves like a music visualiser without
   ever playing a sound, and it never listens to the pointer: no mouse, no
   touch, no keyboard. */

(() => {
  const canvas = document.querySelector(".tunnel-canvas");
  const ctx = canvas && canvas.getContext("2d");
  if (!ctx) return;

  const TAU = Math.PI * 2;

  /* World units. Rings run from Z_FAR down to Z_NEAR in front of the camera and
     then wrap back to the far end, so the spacing never changes. */
  const RINGS = 30;
  const SEGMENTS = 56;
  const Z_NEAR = 54;
  const Z_FAR = 980;
  const SPACING = (Z_FAR - Z_NEAR) / RINGS;
  const FOV = 520;
  const RADIUS = 150;
  const SPEED = 205;

  /* suite mint through timeline blue to sightline violet, the three cool hues. */
  const HUES = [
    [79, 216, 200],
    [108, 182, 255],
    [169, 155, 255],
  ];

  const BANDS = 32;
  const bands = new Float32Array(BANDS);

  /* Every ring keeps its own band and phase for good: taking them from the
     draw order instead made rings twitch whenever the queue resorted. */
  const rings = [];
  for (let i = 0; i < RINGS; i++) {
    rings.push({
      z: Z_NEAR + i * SPACING,
      // Alternate rings draw the other half of their segments and sit half a
      // segment around, which is what gives the tube its cuboid lattice.
      side: i % 2,
      spin: (i % 2) * 0.5 * (TAU / SEGMENTS),
      band: (i * 5) % BANDS,
      seed: i,
    });
  }

  const smooth = (edge0, edge1, v) => {
    const x = Math.min(1, Math.max(0, (v - edge0) / (edge1 - edge0)));
    return x * x * (3 - 2 * x);
  };

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let w = 0;
  let h = 0;
  let cx = 0;
  let cy = 0;
  let t = 0;
  let level = 0;
  let raf = 0;
  let last = 0;

  function resize() {
    const box = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = Math.round(box.width);
    h = Math.round(box.height);
    if (!w || !h) return;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx = w / 2;
    cy = h / 2;
  }

  /* A fake track, not noise: 96 BPM, a kick on every beat with the downbeats
     accented, hats on the eighths, a pad that swells over the bar and a melody
     that wanders across the mid bands. It is smoothed the way an analyser
     smooths, with a fast attack and a slow release, which is what makes the
     whole thing breathe on the beat instead of wriggling. */
  const BEAT = 60 / 96;

  function listen(dt) {
    const beat = t / BEAT;
    const kick = Math.pow(Math.max(0, 1 - (beat % 1)), 4) * (beat % 4 < 2 ? 1 : 0.7);
    const hat = Math.pow(Math.max(0, 1 - ((beat * 2) % 1)), 10);
    const swell = 0.5 + 0.5 * Math.sin((beat / 4) * TAU);
    const centre = 0.28 + 0.2 * Math.sin((beat / 8) * TAU);
    const melody = 0.55 + 0.45 * Math.sin((beat / 2) * TAU);

    let sum = 0;
    for (let b = 0; b < BANDS; b++) {
      const x = b / (BANDS - 1);
      const low = Math.max(0, 1 - x * 2.4);
      const air = Math.max(0, (x - 0.55) * 2.2);
      const mid = Math.exp(-Math.pow((x - centre) * 5.5, 2));
      const target = Math.min(
        1,
        0.1 + kick * low * 1.05 + hat * air * 0.55 + mid * melody * 0.7 + swell * 0.06
      );
      bands[b] += (target - bands[b]) * Math.min(1, dt * (target > bands[b] ? 18 : 4));
      sum += bands[b];
    }
    level += (sum / BANDS - level) * Math.min(1, dt * 6);
  }

  function tint(p) {
    const span = (HUES.length - 1) * p;
    const i = Math.min(HUES.length - 2, Math.floor(span));
    const f = span - i;
    const a = HUES[i];
    const b = HUES[i + 1];
    return [
      Math.round(a[0] + (b[0] - a[0]) * f),
      Math.round(a[1] + (b[1] - a[1]) * f),
      Math.round(a[2] + (b[2] - a[2]) * f),
    ];
  }

  function render() {
    if (!w || !h) return;
    ctx.clearRect(0, 0, w, h);

    // Painter's order: farthest rings first, so the near ones sit over them.
    const queue = rings.slice().sort((a, b) => b.z - a.z);
    const step = TAU / SEGMENTS;
    const glow = 0.55 + level * 1.1;

    for (let k = 0; k < queue.length; k++) {
      const ring = queue[k];
      const z0 = ring.z;
      const z1 = z0 + SPACING;
      const near = (Z_FAR - z0) / (Z_FAR - Z_NEAR); // 0 far, 1 near
      const s0 = FOV / z0;
      const s1 = FOV / z1;

      /* A ring dissolves into the far end and again as it passes the camera.
         Without the near fade each ring vanished in one frame, at its biggest,
         which read as a constant twitch. */
      const fade = smooth(0.03, 0.16, near) * (1 - smooth(0.78, 0.99, near));
      const alpha = Math.pow(near, 1.2) * glow * fade * 0.55;
      if (alpha < 0.008) continue;

      // The colour travels along the tunnel and turns over slowly.
      const colour = tint(0.5 + 0.5 * Math.sin(t * 0.3 - near * 3.4));
      ctx.fillStyle =
        "rgba(" + colour[0] + ", " + colour[1] + ", " + colour[2] + ", " + alpha.toFixed(3) + ")";

      // This ring's width follows its own band, so the tube swells in waves.
      const pulse = 1 + (bands[ring.band] - 0.25) * 0.5;
      const base = ring.spin + t * 0.06;

      // One path per ring: every drawn segment is its own rib of the lattice.
      ctx.beginPath();
      for (let i = 0; i < SEGMENTS; i++) {
        if (i % 2 !== ring.side) continue;
        const a0 = i * step + base;
        const a1 = a0 + step;
        const r = RADIUS * pulse * (0.9 + bands[(ring.seed + i * 3) % BANDS] * 0.34);
        const c0 = Math.cos(a0);
        const n0 = Math.sin(a0);
        const c1 = Math.cos(a1);
        const n1 = Math.sin(a1);
        ctx.moveTo(cx + c0 * r * s0, cy + n0 * r * s0);
        ctx.lineTo(cx + c1 * r * s0, cy + n1 * r * s0);
        ctx.lineTo(cx + c1 * r * s1, cy + n1 * r * s1);
        ctx.lineTo(cx + c0 * r * s1, cy + n0 * r * s1);
        ctx.closePath();
      }
      ctx.fill();
    }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    t += dt;

    listen(dt);

    const speed = SPEED * (0.85 + level * 0.9);
    for (let i = 0; i < rings.length; i++) {
      const ring = rings[i];
      ring.z -= speed * dt;
      if (ring.z < Z_NEAR) ring.z += Z_FAR - Z_NEAR;
    }

    render();
  }

  function start() {
    if (raf || reduce) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    if (!raf) return;
    cancelAnimationFrame(raf);
    raf = 0;
  }

  resize();
  listen(0.1);
  render();

  if (reduce) {
    // A still frame is the whole effect under reduced motion; resizes redraw it.
    if ("ResizeObserver" in window) new ResizeObserver(render).observe(canvas);
    return;
  }

  if ("ResizeObserver" in window) {
    new ResizeObserver(() => {
      resize();
      if (!raf) render();
    }).observe(canvas);
  } else {
    window.addEventListener("resize", resize);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
    else start();
  });

  // Only animate while the hero is on screen, but only once it has been on it:
  // the observer's first callback decides whether to start.
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !document.hidden) start();
        else stop();
      },
      { rootMargin: "150px" }
    ).observe(canvas);
  } else {
    start();
  }
})();
