/* The hero tunnel: a cuboid warptunnel behind the hero copy.
   Rings of alternating circles stream toward the camera, after the idea in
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
  const RINGS = 46;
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

  /* A small deterministic generator, so every ring draws the same odd
     personality on every load and every redraw instead of re-rolling. */
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let x = Math.imul(a ^ (a >>> 15), 1 | a);
      x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* The same stable 0..1 hash per ring/circle pair: a circle's nudge and size
     are constant for its whole life, so the unevenness flows instead of
     flickering between frames. */
  const hash = (n) => {
    const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
  };

  /* Every ring keeps its own band and phase for good: taking them from the
     draw order instead made rings twitch whenever the queue resorted. */
  const rand = rng(0x9e3779b9);
  const rings = [];
  for (let i = 0; i < RINGS; i++) {
    rings.push({
      z: Z_NEAR + i * SPACING,
      seed: i,
      // Alternate rings draw the other half of their segments, and each ring
      // takes its own rotation so the lattice never lines up into stripes.
      side: i % 2,
      spin: rand() * TAU,
      /* Each ring stays tuned to one band for good, so a loud kick swells the
         same rings every time instead of re-rolling which peak belongs where. */
      band: Math.floor(rand() * BANDS),
      // Size, lobe count, phase and roughness are drawn once per ring: no two
      // hoops are the same shape, and each keeps that shape as it streams.
      bias: 1 + (rand() - 0.5) * 0.26,
      lobes: 2 + Math.floor(rand() * 4),
      phase: rand() * TAU,
      rough: 0.03 + rand() * 0.09,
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
  let flow = SPEED;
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
    const kick = Math.pow(Math.max(0, 1 - (beat % 1)), 3) * (beat % 4 < 2 ? 1 : 0.7);
    const hat = Math.pow(Math.max(0, 1 - ((beat * 2) % 1)), 8);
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
      // Softer attack and a longer release than an analyser: the old values
      // snapped on every transient, which read as the tube twitching.
      /* Fast enough to answer a kick, slow enough that the hoop swells over
         a handful of frames instead of snapping in one. */
      bands[b] += (target - bands[b]) * Math.min(1, dt * (target > bands[b] ? 12 : 2.8));
      sum += bands[b];
    }
    level += (sum / BANDS - level) * Math.min(1, dt * 2);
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
    const glow = 0.7 + level * 0.45;

    // Circles are stroked, so round joins keep the arcs clean at any width.
    ctx.lineJoin = "round";
    ctx.lineCap = "round";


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
      /* This ring's band decides how it reads: louder grows the hoop, thickens
         it and pales it toward white; the smoothed band values are what keep
         that swell an ease rather than a twitch. */
      const energy = bands[ring.band];
      const alpha = Math.pow(near, 1.2) * glow * fade * (0.05 + energy * 0.34);
      if (alpha < 0.008) continue;

      // The colour travels along the tunnel and turns over slowly.
      const colour = tint(0.5 + 0.5 * Math.sin(t * 0.3 - near * 3.4));
      const lift = energy * 0.5;
      ctx.strokeStyle =
        "rgba(" +
        Math.round(colour[0] + (238 - colour[0]) * lift) + ", " +
        Math.round(colour[1] + (246 - colour[1]) * lift) + ", " +
        Math.round(colour[2] + (255 - colour[2]) * lift) + ", " +
        alpha.toFixed(3) + ")";

      const base = ring.spin + t * 0.05;
      const avgR = RADIUS * (1 + (energy - 0.15) * 0.55) * ring.bias;

      /* Rings sit between z0 and z1, so their circles are placed at the middle
         depth and sized by the gap: small and tight far away, wide up close. */
      const sm = FOV / (z0 + SPACING * 0.5);
      ctx.lineWidth = Math.max(0.7, Math.min(3, avgR * (s0 - s1) * 0.1));

      // One path per ring: every drawn segment is its own circle.
      ctx.beginPath();
      for (let i = 0; i < SEGMENTS; i++) {
        if (i % 2 !== ring.side) continue;
        /* Its own angle nudge, its ring's own lobe count and roughness, and
           its own size: the wall is lopsided, but always in the same way. */
        const a =
          i * step + step * 0.5 + base + (hash(ring.seed * 53 + i * 7) - 0.5) * step * 0.8;
        const shape = 1 + Math.sin(a * ring.lobes + ring.phase + z0 * 0.015 + t * 0.4) * ring.rough;
        const r = avgR * shape * (0.9 + hash(ring.seed * 97 + i) * 0.2);
        const rad = Math.max(0.6, r * (s0 - s1) * 0.5);
        const x = cx + Math.cos(a) * r * sm;
        const y = cy + Math.sin(a) * r * sm;
        ctx.moveTo(x + rad, y);
        ctx.arc(x, y, rad, 0, TAU);
      }
      ctx.stroke();
    }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    t += dt;

    listen(dt);

    /* The track lifts the speed on the kick, but the change is eased in over
       about half a second: following the beat directly made the whole tube
       lurch forward on every beat. */
    const speed = SPEED * (0.9 + level * 0.3);
    flow += (speed - flow) * Math.min(1, dt * 1.2);
    for (let i = 0; i < rings.length; i++) {
      const ring = rings[i];
      ring.z -= flow * dt;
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
