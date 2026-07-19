/* =========================================================
   One Wish Willow Meter — interaction logic
   ========================================================= */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- state ---------------- */
  const state = { wish: "", value: null, tier: null, soundOn: true };

  /* ---------------- scene manager ---------------- */
  const scenes = {
    intro: $("scene-intro"),
    wish:  $("scene-wish"),
    break: $("scene-break"),
    meter: $("scene-meter"),
  };
  let current = "intro";

  function goto(name, onReady) {
    if (name === current) return;
    const from = scenes[current];
    const to = scenes[name];
    from.classList.add("scene--exit");
    const delay = prefersReduced ? 0 : 460;
    setTimeout(() => {
      from.hidden = true;
      from.classList.remove("scene--exit", "is-active");
      to.hidden = false;
      to.classList.add("is-active");
      current = name;
      window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
      if (onReady) onReady();
    }, delay);
  }

  /* ---------------- sound (WebAudio, no assets) ---------------- */
  let audioCtx = null;
  function ac() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    return audioCtx;
  }
  function tone(freq, dur, type = "sine", gain = 0.14, slideTo = null) {
    if (!state.soundOn) return;
    const ctx = ac();
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume();
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
  function noiseBurst(dur = 0.35, gain = 0.4) {
    if (!state.soundOn) return;
    const ctx = ac();
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume();
    const t = ctx.currentTime;
    const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const filt = ctx.createBiquadFilter();
    filt.type = "highpass";
    filt.frequency.value = 900;
    src.connect(filt).connect(g).connect(ctx.destination);
    src.start(t);
  }
  const sfx = {
    open:  () => { tone(330, 0.5, "sine", 0.12, 660); setTimeout(() => tone(880, 0.6, "triangle", 0.08), 120); },
    lock:  () => { tone(520, 0.12, "square", 0.1); setTimeout(() => tone(780, 0.14, "square", 0.09), 90); },
    tick:  () => tone(220, 0.05, "square", 0.05),
    crack: () => { noiseBurst(0.4, 0.5); tone(140, 0.4, "sawtooth", 0.16, 60); },
    chime: () => { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.5, "triangle", 0.1), i * 90)); },
    doom:  () => { [330, 260, 175, 110].forEach((f, i) => setTimeout(() => tone(f, 0.6, "sawtooth", 0.12), i * 130)); },
  };

  /* ---------------- floating dust ---------------- */
  (function dust() {
    if (prefersReduced) return;
    const layer = $("dust");
    const N = 26;
    for (let i = 0; i < N; i++) {
      const m = document.createElement("span");
      m.className = "mote";
      const size = 2 + Math.random() * 4;
      m.style.width = m.style.height = size + "px";
      m.style.left = Math.random() * 100 + "vw";
      m.style.setProperty("--drift", (Math.random() * 60 - 30) + "px");
      m.style.animationDuration = (10 + Math.random() * 14) + "s";
      m.style.animationDelay = (-Math.random() * 20) + "s";
      m.style.opacity = 0.2 + Math.random() * 0.5;
      layer.appendChild(m);
    }
  })();

  /* ---------------- SCENE 1: open box ---------------- */
  const boxWrap = $("boxWrap");
  let opened = false;
  function openBox() {
    if (opened) return;
    opened = true;
    boxWrap.classList.add("is-open");
    $("introHint").textContent = "Willow bangkit\u2026";
    sfx.open();
    setTimeout(() => goto("wish"), prefersReduced ? 200 : 1300);
  }
  boxWrap.addEventListener("click", openBox);
  boxWrap.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openBox(); } });
  $("openBtn").addEventListener("click", openBox);

  /* ---------------- SCENE 2: wish ---------------- */
  $("wishForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const val = $("wishInput").value.trim();
    state.wish = val;
    const input = $("wishInput");
    input.classList.remove("glow"); void input.offsetWidth; input.classList.add("glow");
    sfx.lock();
    setTimeout(() => goto("break"), prefersReduced ? 150 : 520);
  });

  /* ---------------- SCENE 3: break / potek (press & hold) ---------------- */
  const breakZone = $("breakZone");
  const tensionFill = $("tensionFill");
  const HOLD_MS = 1400;
  let pressing = false, snapped = false, startT = 0, rafId = 0, lastTick = 0;

  function tick() {
    if (!pressing) return;
    const p = Math.min(1, (performance.now() - startT) / HOLD_MS);
    tensionFill.style.width = (p * 100) + "%";
    breakZone.style.setProperty("--bend", (p * 14).toFixed(2));
    if (performance.now() - lastTick > 90 - p * 60) { sfx.tick(); lastTick = performance.now(); }
    if (p >= 1) { snap(); return; }
    rafId = requestAnimationFrame(tick);
  }
  function startPress(e) {
    if (snapped || pressing) return;
    e.preventDefault();
    pressing = true; startT = performance.now(); lastTick = 0;
    breakZone.classList.add("pressing");
    if (ac() && ac().state === "suspended") ac().resume();
    rafId = requestAnimationFrame(tick);
  }
  function cancelPress() {
    if (!pressing || snapped) return;
    pressing = false;
    cancelAnimationFrame(rafId);
    breakZone.classList.remove("pressing");
    breakZone.style.setProperty("--bend", 0);
    tensionFill.style.width = "0%";
    $("breakHint").textContent = "Belum patah! Tekan & tahan lebih lama.";
  }
  function snap() {
    if (snapped) return;
    snapped = true; pressing = false;
    cancelAnimationFrame(rafId);
    breakZone.classList.remove("pressing");
    breakZone.classList.add("snapped");
    tensionFill.style.width = "100%";
    sfx.crack();
    if (navigator.vibrate) navigator.vibrate([40, 30, 90]);
    const flash = $("crackFlash");
    flash.classList.remove("go"); void flash.offsetWidth; flash.classList.add("go");
    spawnSparks();
    setTimeout(() => { computeResult(); goto("meter", runMeter); }, prefersReduced ? 300 : 1050);
  }
  function spawnSparks() {
    const layer = $("sparkLayer");
    layer.innerHTML = "";
    const N = prefersReduced ? 6 : 22;
    for (let i = 0; i < N; i++) {
      const s = document.createElement("span");
      s.className = "spark";
      const ang = Math.random() * Math.PI * 2;
      const dist = 60 + Math.random() * 150;
      s.style.setProperty("--sx", Math.cos(ang) * dist + "px");
      s.style.setProperty("--sy", Math.sin(ang) * dist + "px");
      s.style.animationDelay = (Math.random() * 0.08) + "s";
      layer.appendChild(s);
      void s.offsetWidth; s.classList.add("fly");
    }
  }
  breakZone.addEventListener("pointerdown", startPress);
  breakZone.addEventListener("pointerup", cancelPress);
  breakZone.addEventListener("pointerleave", cancelPress);
  breakZone.addEventListener("pointercancel", cancelPress);
  breakZone.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) startPress(e); });
  breakZone.addEventListener("keyup", (e) => { if (e.key === "Enter" || e.key === " ") cancelPress(); });
  window.addEventListener("blur", cancelPress);

  /* ---------------- SCENE 4: meter ---------------- */
  const TIERS = [
    { key: "cursed",  min: 0,  max: 20,  label: "Terkutuk",   tone: "tone-cursed",
      verdicts: ["Terkutuk Willow", "Nasib Gelap", "Sial Berat"],
      omens: [
        "Ranting patah melengkung ke dalam \u2014 pertanda buruk. Willow menolak hasratmu malam ini.",
        "Asap gelap keluar dari retakannya. Sebaiknya kamu tidak keluar rumah hari ini\u2026",
        "Willow menangis. Permintaanmu berbalik menjadi kutukan kecil. Berhati-hatilah."
      ] },
    { key: "unlucky", min: 20, max: 40, label: "Sial",       tone: "tone-unlucky",
      verdicts: ["Kurang Beruntung", "Angin Tak Berpihak", "Hari yang Berat"],
      omens: [
        "Retakan tidak rata. Takdir masih ragu \u2014 hari-harimu akan sedikit tersendat.",
        "Willow berbisik samar. Permintaanmu terdengar, tapi harus menunggu giliran.",
        "Ada duri kecil di jalanmu. Tetap waspada, tapi jangan menyerah."
      ] },
    { key: "neutral", min: 40, max: 60, label: "Seimbang",   tone: "tone-neutral",
      verdicts: ["Takdir Seimbang", "Netral Willow", "Di Persimpangan"],
      omens: [
        "Ranting patah tepat di tengah. Semesta belum memutuskan \u2014 kamu yang menentukan arah.",
        "Willow diam menimbang. Keberuntunganmu ada di tanganmu sendiri hari ini.",
        "Seimbang sempurna. Satu langkah berani bisa memiringkan takdir ke sisimu."
      ] },
    { key: "lucky",   min: 60, max: 80, label: "Beruntung",  tone: "tone-lucky",
      verdicts: ["Beruntung!", "Angin Berpihak", "Senyum Willow"],
      omens: [
        "Retakan bersih dan lurus. Willow merestui \u2014 pintu-pintu kecil akan terbuka untukmu.",
        "Percikan keemasan muncul saat patah. Hasratmu didengar dengan baik.",
        "Willow tersenyum. Hari ini condong ke arah yang kamu inginkan."
      ] },
    { key: "blessed", min: 80, max: 100, label: "Diberkati", tone: "tone-blessed",
      verdicts: ["Diberkati Willow!", "Keberuntungan Emas", "Restu Penuh"],
      omens: [
        "Cahaya emas membanjiri retakan. Willow mengabulkan sepenuhnya \u2014 permintaanmu tersegel oleh takdir.",
        "Patahan sempurna, tanpa serpihan. Ini pertanda paling langka: nasib berpihak total padamu.",
        "Willow bersinar terang. Ucapkan terima kasih \u2014 keberuntungan besar sedang menuju ke arahmu."
      ] },
  ];
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  function computeResult() {
    // slight bell-ish bias toward the middle, full 1..99 range
    const r = (Math.random() + Math.random()) / 2;
    state.value = Math.max(1, Math.min(99, Math.round(r * 100)));
    state.tier = TIERS.find((t) => state.value >= t.min && state.value < t.max) || TIERS[TIERS.length - 1];
  }

  // build gauge ticks once
  (function buildTicks() {
    const g = $("gaugeTicks");
    g.classList.add("gauge-ticks");
    const cx = 150, cy = 150, rOuter = 126, rInner = 112;
    for (let i = 0; i <= 10; i++) {
      const ang = Math.PI - (i / 10) * Math.PI; // 180deg -> 0deg
      const x1 = cx + Math.cos(ang) * rOuter, y1 = cy - Math.sin(ang) * rOuter;
      const x2 = cx + Math.cos(ang) * rInner, y2 = cy - Math.sin(ang) * rInner;
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", x1.toFixed(1)); line.setAttribute("y1", y1.toFixed(1));
      line.setAttribute("x2", x2.toFixed(1)); line.setAttribute("y2", y2.toFixed(1));
      g.appendChild(line);
    }
  })();

  function runMeter() {
    const needle = $("needle");
    const valEl = $("gaugeValue");
    const labelEl = $("gaugeLabel");
    const card = $("resultCard");
    const wrap = $("scene-meter");

    // reset
    needle.setAttribute("transform", "rotate(-90 150 150)");
    valEl.textContent = "0";
    labelEl.textContent = "\u00a0";
    card.classList.remove("reveal");
    labelEl.className = "gauge-label";
    ["tone-cursed","tone-unlucky","tone-neutral","tone-lucky","tone-blessed"].forEach((c)=>wrap.classList.remove(c));

    const v = state.value, tier = state.tier;
    const angle = -90 + (v / 100) * 180; // -90 (left) .. +90 (right)

    // dramatic needle wind-up then settle
    setTimeout(() => {
      if (!prefersReduced) {
        needle.setAttribute("transform", "rotate(70 150 150)");
        setTimeout(() => needle.setAttribute("transform", `rotate(${angle} 150 150)`), 260);
      } else {
        needle.setAttribute("transform", `rotate(${angle} 150 150)`);
      }
      // count up
      const dur = prefersReduced ? 200 : 1500;
      const t0 = performance.now();
      (function count(now) {
        const p = Math.min(1, (now - t0) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        valEl.textContent = Math.round(eased * v);
        if (state.soundOn && p < 1 && Math.random() < 0.3) tone(300 + eased * 500, 0.03, "square", 0.03);
        if (p < 1) requestAnimationFrame(count);
        else finishMeter();
      })(t0 + 0);
    }, 250);

    function finishMeter() {
      valEl.textContent = v;
      labelEl.textContent = tier.label;
      labelEl.classList.add(tier.tone);
      wrap.classList.add(tier.tone);

      $("resultVerdict").textContent = pick(tier.verdicts);
      $("resultWish").textContent = state.wish
        ? `\u201c${state.wish}\u201d`
        : "\u201cKamu memilih diam \u2014 takdir yang bicara.\u201d";
      $("resultOmen").textContent = pick(tier.omens);
      card.classList.add("reveal");
      $("meterKicker").textContent = "Willow telah bicara\u2026";

      if (tier.key === "cursed" || tier.key === "unlucky") sfx.doom();
      else sfx.chime();
    }
  }

  /* ---------------- again / share ---------------- */
  $("againBtn").addEventListener("click", () => {
    // reset break scene
    snapped = false; pressing = false;
    breakZone.classList.remove("snapped", "pressing");
    breakZone.style.setProperty("--bend", 0);
    tensionFill.style.width = "0%";
    $("crackFlash").classList.remove("go");
    $("sparkLayer").innerHTML = "";
    $("breakHint").innerHTML = "Tekan &amp; tahan &mdash; makin lama, makin dekat takdirmu.";
    $("wishInput").value = "";
    $("shareHint").textContent = "\u00a0";
    state.wish = ""; state.value = null; state.tier = null;
    goto("wish");
  });

  $("shareBtn").addEventListener("click", async () => {
    const text = `One Wish Willow Meter \u2014 aku dapat ${state.value}/100 (${state.tier.label})! ` +
                 (state.wish ? `Permintaanku: \u201c${state.wish}\u201d. ` : "") +
                 "Coba keberuntunganmu di One Wish Willow. #Obsession";
    try {
      if (navigator.share) { await navigator.share({ title: "One Wish Willow Meter", text }); return; }
      await navigator.clipboard.writeText(text);
      $("shareHint").textContent = "Hasil disalin ke clipboard!";
    } catch (_) {
      $("shareHint").textContent = "Tidak bisa menyalin \u2014 tapi takdirmu tetap tercatat.";
    }
  });

  /* ---------------- sound toggle ---------------- */
  const soundToggle = $("soundToggle");
  soundToggle.addEventListener("click", () => {
    state.soundOn = !state.soundOn;
    soundToggle.setAttribute("aria-pressed", String(state.soundOn));
    if (state.soundOn) { const c = ac(); if (c && c.state === "suspended") c.resume(); tone(660, 0.12, "triangle", 0.1); }
  });
})();
