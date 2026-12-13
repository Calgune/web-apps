/* =========================================================
   MEGADETH fan page – scripts
   Sections:
     1. Helpers (DOM, sound, toasts)
     2. Secrets (easter egg tracker)
     3. Clock (+ Doomsday mode)
     4. Top bar, scroll progress, parallax, back-to-top, mobile menu
     5. Page transitions, reveal-on-scroll, typewriter, counters, marquee
     6. Audio players with visualizer (home)
     7. Gallery lightbox (gallery)
     8. Contact form validation (contact)
     9. Easter eggs & effects
   ========================================================= */

"use strict";

/* ---------- 1. Helpers ---------- */

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const pad = (n) => String(n).padStart(2, "0");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const page = document.body.dataset.page;

let audioCtx = null;

function getAudioCtx() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!audioCtx) audioCtx = new AC();
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}

/** Short synthesized beep – no audio files needed. */
function beep(freq = 880, duration = 0.12, volume = 0.05, type = "square") {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration + 0.02);
}

/** Continuous tone (the classic "no signal" TV beep). Returns a stop function. */
function startTone(freq = 1000, volume = 0.025) {
  const ctx = getAudioCtx();
  if (!ctx) return () => {};
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = freq;
  gain.gain.value = volume;
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  return () => {
    gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    osc.stop(ctx.currentTime + 0.3);
  };
}

/** Explosion: filtered white noise with a long decay. */
function boom() {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const length = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3);
  }
  const noise = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  noise.buffer = buffer;
  filter.type = "lowpass";
  filter.frequency.value = 700;
  gain.gain.value = 0.35;
  noise.connect(filter).connect(gain).connect(ctx.destination);
  noise.start();
}

/** Small notification in the top-right corner (replaces alert()). */
function toast(message, { icon = "🤘", duration = 3800, variant = "" } = {}) {
  let stack = $("#toast-stack");
  if (!stack) {
    stack = document.createElement("div");
    stack.id = "toast-stack";
    stack.className = "toast-stack";
    stack.setAttribute("aria-live", "polite");
    document.body.append(stack);
  }

  const el = document.createElement("div");
  el.className = `toast ${variant}`;
  const iconEl = document.createElement("span");
  iconEl.className = "toast__icon";
  iconEl.textContent = icon;
  const msgEl = document.createElement("span");
  msgEl.textContent = message;
  el.append(iconEl, msgEl);
  stack.append(el);

  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("is-in")));
  setTimeout(() => {
    el.classList.remove("is-in");
    setTimeout(() => el.remove(), 500);
  }, duration);
}

/* ---------- 2. Secrets ---------- */

const SECRETS = [
  { id: "nuke", name: "Countdown to Extinction", hint: "Some buttons should never be pressed. This one wants to be pressed three times." },
  { id: "doomsday", name: "Doomsday Clock", hint: "Time is running out… try poking the clock. A lot." },
  { id: "konami", name: "Rattlehead Rain", hint: "A classic cheat code from 1986 – the year Peace Sells came out." },
  { id: "headbang", name: "Headbanger", hint: "Type the band's name anywhere on the page." },
  { id: "metallica", name: "Fired in '83", hint: "Type the name of a certain other band from L.A.…" },
  { id: "hangar", name: "Hangar 18", hint: "Type the name of the place where the aliens are kept." },
  { id: "eighteen", name: "Photo No. 18", hint: "Look through the gallery photos. All of them." },
  { id: "wanderer", name: "Prodigal Son", hint: "Leave this tab for a while… then come back." },
  { id: "peace", name: "Who's Buying?", hint: "Tell the contact form that peace sells…" },
  { id: "console", name: "Back Door Dev", hint: "Developers know where to look (F12)." },
];

const SECRETS_KEY = "megadeth-secrets";

function loadFound() {
  try {
    return new Set(JSON.parse(localStorage.getItem(SECRETS_KEY)) || []);
  } catch {
    return new Set();
  }
}

const found = loadFound();

function saveFound() {
  try {
    localStorage.setItem(SECRETS_KEY, JSON.stringify([...found]));
  } catch {
    /* storage may be blocked – progress simply won't persist */
  }
}

/** Marks a secret as found. Returns true only the first time. */
function unlock(id) {
  if (found.has(id)) return false;
  const secret = SECRETS.find((s) => s.id === id);
  if (!secret) return false;

  found.add(id);
  saveFound();
  updateSecretsUI();
  toast(`Secret found: ${secret.name} (${found.size}/${SECRETS.length})`, { icon: "🏆", variant: "toast--gold", duration: 4500 });

  if (found.size === SECRETS.length) setTimeout(allSecretsFound, 1500);
  return true;
}

function updateSecretsUI() {
  const count = $("#secrets-count");
  const btn = $("#secrets-btn");
  if (count) count.textContent = `${found.size}/${SECRETS.length}`;
  if (btn) btn.classList.toggle("is-complete", found.size === SECRETS.length);

  const dialog = $("#secrets-dialog");
  if (dialog) renderSecretsList(dialog);
}

function renderSecretsList(dialog) {
  $(".secrets__progress", dialog).textContent =
    found.size === SECRETS.length
      ? "All secrets found. You are Rattlehead certified! 🏆"
      : `${found.size} of ${SECRETS.length} found. Keep digging…`;
  $(".secrets__bar span", dialog).style.width = `${(found.size / SECRETS.length) * 100}%`;

  const list = $(".secrets__list", dialog);
  list.innerHTML = "";
  SECRETS.forEach((secret) => {
    const isFound = found.has(secret.id);
    const li = document.createElement("li");
    li.className = isFound ? "is-found" : "";
    li.innerHTML = `<span class="icon" aria-hidden="true"></span><strong></strong><small></small>`;
    $(".icon", li).textContent = isFound ? "🏆" : "🔒";
    $("strong", li).textContent = isFound ? secret.name : "???";
    $("small", li).textContent = secret.hint;
    list.append(li);
  });
}

function openSecrets() {
  let dialog = $("#secrets-dialog");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "secrets-dialog";
    dialog.className = "secrets";
    dialog.setAttribute("aria-labelledby", "secrets-title");
    dialog.innerHTML = `
      <div class="secrets__head">
        <h2 id="secrets-title">Secrets</h2>
        <button class="secrets__close" type="button" aria-label="Close">×</button>
      </div>
      <p class="secrets__progress"></p>
      <div class="secrets__bar"><span></span></div>
      <ul class="secrets__list"></ul>
      <button class="secrets__reset" type="button">Reset progress</button>`;
    document.body.append(dialog);

    $(".secrets__close", dialog).addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog) dialog.close(); // click on the backdrop
    });
    $(".secrets__reset", dialog).addEventListener("click", () => {
      if (!confirm("Forget all found secrets?")) return;
      found.clear();
      saveFound();
      updateSecretsUI();
    });
  }

  renderSecretsList(dialog);
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
}

function allSecretsFound() {
  skullRain(9000, ["💀", "🏆", "🤘", "☢️"]);
  toast("All secrets found – you are Rattlehead certified! Stay heavy.", { icon: "👑", variant: "toast--gold", duration: 7000 });
}

$("#secrets-btn")?.addEventListener("click", openSecrets);
updateSecretsUI();

/* ---------- 3. Clock ---------- */

const clockEl = $("#clock");
let doomsday = false;

function updateClock() {
  if (!clockEl) return;
  const now = new Date();

  if (doomsday) {
    // "Countdown to Extinction": time left until midnight
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    const left = Math.floor((midnight - now) / 1000);
    const h = Math.floor(left / 3600);
    const m = Math.floor((left % 3600) / 60);
    const s = left % 60;
    clockEl.textContent = `T-${pad(h)}:${pad(m)}:${pad(s)}`;
  } else {
    clockEl.textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  }
}

updateClock();
setInterval(updateClock, 1000);

if (clockEl) {
  let clockClicks = 0;
  let clockTimer;

  clockEl.addEventListener("click", () => {
    clockClicks++;
    clearTimeout(clockTimer);
    clockTimer = setTimeout(() => (clockClicks = 0), 1500);

    if (clockClicks < 5) return;
    clockClicks = 0;
    doomsday = !doomsday;
    clockEl.classList.toggle("is-doomsday", doomsday);
    clockEl.title = doomsday ? "Countdown to Extinction – time left until midnight" : "Local time";
    updateClock();
    beep(doomsday ? 220 : 660, 0.25, 0.05, "sawtooth");

    if (doomsday) {
      toast("Doomsday clock engaged. Counting down to midnight…", { icon: "⏳", variant: "toast--danger" });
      unlock("doomsday");
    } else {
      toast("Crisis averted. Back to normal time.", { icon: "🕊️" });
    }
  });
}

/* ---------- 4. Top bar, progress, parallax, back-to-top, menu ---------- */

const topbar = $("#topbar");
const progressBar = $("#scroll-progress");
const heroBg = $(".hero__bg");

const backTop = document.createElement("button");
backTop.className = "back-top";
backTop.type = "button";
backTop.setAttribute("aria-label", "Back to top");
backTop.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4l8 8h-5v8H9v-8H4z"/></svg>`;
backTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" }));
document.body.append(backTop);

let ticking = false;

function onScroll() {
  const y = window.scrollY;
  const max = document.documentElement.scrollHeight - window.innerHeight;

  topbar?.classList.toggle("is-scrolled", y > 40);
  if (progressBar) progressBar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
  backTop.classList.toggle("is-visible", y > window.innerHeight * 0.8);

  if (heroBg && !reducedMotion && y < window.innerHeight * 1.3) {
    heroBg.style.transform = `translate3d(0, ${y * 0.35}px, 0) scale(1.08)`;
  }
  ticking = false;
}

window.addEventListener(
  "scroll",
  () => {
    if (!ticking) {
      requestAnimationFrame(onScroll);
      ticking = true;
    }
  },
  { passive: true }
);
onScroll();

// mobile menu
const burger = $("#burger");
const navbar = $("#navbar");

function setMenu(open) {
  if (!burger || !navbar) return;
  burger.setAttribute("aria-expanded", String(open));
  burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  navbar.classList.toggle("is-open", open);
}

burger?.addEventListener("click", () => setMenu(burger.getAttribute("aria-expanded") !== "true"));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") setMenu(false);
});

/* ---------- 5. Transitions, reveal, typewriter, counters, marquee ---------- */

// fade out before going to another page of the site
document.addEventListener("click", (e) => {
  const link = e.target.closest("a[href]");
  if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (link.target === "_blank" || link.hasAttribute("download")) return;

  const url = new URL(link.href, location.href);
  const isSamePage = url.pathname === location.pathname && url.hash;
  if (url.origin !== location.origin || isSamePage || !url.pathname.endsWith(".html")) return;

  e.preventDefault();
  setMenu(false);
  document.body.classList.add("is-leaving");
  setTimeout(() => (location.href = url.href), 250);
});

// coming back with the browser's back button (bfcache) – show the page again
window.addEventListener("pageshow", (e) => {
  if (e.persisted) document.body.classList.remove("is-leaving");
});

// reveal elements when they scroll into view (with a small stagger)
const revealEls = $$(".reveal");

if ("IntersectionObserver" in window && !reducedMotion) {
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries
        .filter((entry) => entry.isIntersecting)
        .forEach((entry, i) => {
          const el = entry.target;
          el.style.transitionDelay = `${Math.min(i, 6) * 80}ms`;
          el.classList.add("is-visible");
          el.addEventListener("transitionend", () => (el.style.transitionDelay = ""), { once: true });
          revealObserver.unobserve(el);
        });
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
  );
  revealEls.forEach((el) => revealObserver.observe(el));
} else {
  revealEls.forEach((el) => el.classList.add("is-visible"));
}

// typewriter tagline
const typewriter = $("#typewriter");

if (typewriter && !reducedMotion) {
  const text = typewriter.dataset.text;
  typewriter.textContent = "";
  let i = 0;
  setTimeout(function type() {
    typewriter.textContent = text.slice(0, ++i);
    if (i < text.length) setTimeout(type, text[i - 1] === "." ? 160 : 55);
  }, 700);
}

// animated number counters
function animateCounter(el) {
  const target = Number(el.dataset.count);
  const suffix = el.dataset.suffix || "";
  const duration = 1600;
  const start = performance.now();

  (function frame(now) {
    const t = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = Math.round(target * eased) + suffix;
    if (t < 1) requestAnimationFrame(frame);
  })(start);
}

const counters = $$("[data-count]");
if ("IntersectionObserver" in window && !reducedMotion) {
  const counterObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        animateCounter(entry.target);
        counterObserver.unobserve(entry.target);
      });
    },
    { threshold: 0.6 }
  );
  counters.forEach((el) => {
    el.textContent = "0" + (el.dataset.suffix || "");
    counterObserver.observe(el);
  });
}

// seamless marquee: duplicate the items once
const marqueeTrack = $(".marquee__track");
if (marqueeTrack) {
  [...marqueeTrack.children].forEach((li) => {
    const clone = li.cloneNode(true);
    clone.setAttribute("aria-hidden", "true");
    marqueeTrack.append(clone);
  });
}

$("#year") && ($("#year").textContent = new Date().getFullYear());

/* ---------- 6. Audio players ---------- */

const ICON_PLAY = `<svg class="icon-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>`;
const ICON_PAUSE = `<svg class="icon-pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>`;

// Web Audio analysers only work when the page is served over http(s).
// Opened straight from disk (file://) the browser would mute the audio, so we fake the visualizer.
const canAnalyse = location.protocol.startsWith("http") && !!(window.AudioContext || window.webkitAudioContext);

const players = [];
let currentPlayer = null;
let miniPlayer = null;

function formatTime(sec) {
  if (!Number.isFinite(sec)) return "0:00";
  return `${Math.floor(sec / 60)}:${pad(Math.floor(sec % 60))}`;
}

function initPlayer(el) {
  const audio = $("audio", el);
  if (!audio) return;

  audio.removeAttribute("controls");
  audio.preload = "metadata";
  el.classList.add("is-enhanced");
  el.insertAdjacentHTML(
    "beforeend",
    `<button class="player__btn" type="button">${ICON_PLAY}${ICON_PAUSE}</button>
     <div class="player__body">
       <div class="player__meta"><span class="player__title"></span><span class="player__album"></span></div>
       <canvas class="player__viz" aria-hidden="true"></canvas>
       <input class="player__seek" type="range" min="0" max="100" step="0.1" value="0" />
       <div class="player__time"><span class="player__cur">0:00</span><span class="player__dur">0:00</span></div>
     </div>`
  );

  const player = {
    el,
    audio,
    title: el.dataset.title,
    btn: $(".player__btn", el),
    seek: $(".player__seek", el),
    cur: $(".player__cur", el),
    dur: $(".player__dur", el),
    canvas: $(".player__viz", el),
    era: el.closest(".era"),
    analyser: null,
    data: null,
    raf: 0,
    visible: true,
  };

  $(".player__title", el).textContent = player.title;
  $(".player__album", el).textContent = el.dataset.album || "";
  player.btn.setAttribute("aria-label", `Play ${player.title}`);
  player.seek.setAttribute("aria-label", `Seek in ${player.title}`);

  player.btn.addEventListener("click", () => togglePlayer(player));

  audio.addEventListener("loadedmetadata", () => (player.dur.textContent = formatTime(audio.duration)));
  audio.addEventListener("timeupdate", () => {
    const pct = audio.duration ? (audio.currentTime / audio.duration) * 100 : 0;
    player.seek.value = pct;
    player.seek.style.setProperty("--progress", `${pct}%`);
    player.cur.textContent = formatTime(audio.currentTime);
  });
  audio.addEventListener("play", () => {
    el.classList.add("is-playing");
    player.btn.setAttribute("aria-label", `Pause ${player.title}`);
    currentPlayer = player;
    startViz(player);
    updateMiniPlayer();
  });
  audio.addEventListener("pause", () => {
    el.classList.remove("is-playing");
    player.btn.setAttribute("aria-label", `Play ${player.title}`);
    stopViz(player);
    updateMiniPlayer();
  });
  audio.addEventListener("ended", () => {
    audio.currentTime = 0;
  });

  player.seek.addEventListener("input", () => {
    if (audio.duration) audio.currentTime = (player.seek.value / 100) * audio.duration;
    player.seek.style.setProperty("--progress", `${player.seek.value}%`);
  });

  drawIdle(player);
  players.push(player);
}

function togglePlayer(player) {
  if (player.audio.paused) {
    players.forEach((p) => p !== player && p.audio.pause()); // only one track at a time
    if (canAnalyse && !player.analyser) connectAnalyser(player);
    player.audio.play().catch(() => toast("Could not play this track.", { icon: "⚠️", variant: "toast--danger" }));
  } else {
    player.audio.pause();
  }
}

function connectAnalyser(player) {
  try {
    const ctx = getAudioCtx();
    const source = ctx.createMediaElementSource(player.audio);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 64;
    analyser.smoothingTimeConstant = 0.75;
    source.connect(analyser);
    analyser.connect(ctx.destination);
    player.analyser = analyser;
    player.data = new Uint8Array(analyser.frequencyBinCount);
  } catch {
    player.analyser = null; // fall back to the simulated visualizer
  }
}

function sizeCanvas(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

function drawBars(player, values, alpha = 1) {
  const { ctx, w, h } = sizeCanvas(player.canvas);
  const styles = getComputedStyle(document.body);
  const grad = ctx.createLinearGradient(0, h, 0, 0);
  grad.addColorStop(0, styles.getPropertyValue("--accent").trim() || "#ff5a1f");
  grad.addColorStop(1, styles.getPropertyValue("--accent-2").trim() || "#ffb347");

  ctx.clearRect(0, 0, w, h);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = grad;
  const gap = 3;
  const barW = (w - gap * (values.length - 1)) / values.length;
  values.forEach((v, i) => {
    const barH = Math.max(2, v * h);
    ctx.fillRect(i * (barW + gap), h - barH, barW, barH);
  });
}

function drawIdle(player) {
  drawBars(player, Array.from({ length: 32 }, () => 0.06), 0.35);
  player.era?.style.setProperty("--level", 0);
}

function startViz(player) {
  cancelAnimationFrame(player.raf);
  const BARS = 32;
  const smooth = new Array(BARS).fill(0);
  let silentFrames = 0;

  const frame = (t) => {
    let values = null;
    if (player.analyser) {
      player.analyser.getByteFrequencyData(player.data);
      // a muted tab (or a blocked source) gives only zeros – fall back to the simulation
      silentFrames = player.data.some((v) => v > 0) ? 0 : silentFrames + 1;
      if (silentFrames < 45) {
        values = Array.from({ length: BARS }, (_, i) => player.data[i % player.data.length] / 255);
      }
    }
    if (!values) {
      // simulated spectrum: layered sine waves + a "kick drum" pulse
      const kick = Math.pow(Math.max(0, Math.sin(t / 170)), 6);
      values = Array.from({ length: BARS }, (_, i) => {
        const wave = Math.sin(t / 220 + i * 0.55) * 0.25 + Math.sin(t / 90 + i * 1.3) * 0.15;
        const bassBoost = (1 - i / BARS) * kick * 0.5;
        return Math.min(1, Math.max(0.05, 0.35 + wave + bassBoost + Math.random() * 0.12));
      });
    }

    values = values.map((v, i) => (smooth[i] = smooth[i] * 0.6 + v * 0.4));
    drawBars(player, values);

    // make the era's photo "breathe" with the bass
    const bass = values.slice(0, 6).reduce((a, b) => a + b, 0) / 6;
    player.era?.style.setProperty("--level", Math.max(0, bass - 0.25).toFixed(3));

    player.raf = requestAnimationFrame(frame);
  };
  player.raf = requestAnimationFrame(frame);
}

function stopViz(player) {
  cancelAnimationFrame(player.raf);
  drawIdle(player);
}

/* floating "now playing" pill shown when the playing track scrolls out of view */
function createMiniPlayer() {
  miniPlayer = document.createElement("div");
  miniPlayer.className = "mini-player";
  miniPlayer.innerHTML = `
    <button class="mini-player__btn" type="button" aria-label="Pause">${ICON_PAUSE}</button>
    <span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>
    <button class="mini-player__title" type="button"><small>Now playing</small><span></span></button>`;
  document.body.append(miniPlayer);

  $(".mini-player__btn", miniPlayer).addEventListener("click", () => currentPlayer?.audio.pause());
  $(".mini-player__title", miniPlayer).addEventListener("click", () =>
    currentPlayer?.el.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" })
  );
}

function updateMiniPlayer() {
  if (!miniPlayer) return;
  const show = currentPlayer && !currentPlayer.audio.paused && !currentPlayer.visible;
  if (currentPlayer) $(".mini-player__title span", miniPlayer).textContent = currentPlayer.title;
  miniPlayer.classList.toggle("is-visible", Boolean(show));
}

$$(".player").forEach(initPlayer);

if (players.length) {
  createMiniPlayer();
  if ("IntersectionObserver" in window) {
    const playerObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const p = players.find((pl) => pl.el === entry.target);
        if (p) p.visible = entry.isIntersecting;
      });
      updateMiniPlayer();
    });
    players.forEach((p) => playerObserver.observe(p.el));
  }
  window.addEventListener("resize", () => players.forEach((p) => p.audio.paused && drawIdle(p)));
}

/* ---------- 7. Gallery lightbox ---------- */

const galleryItems = $$(".gallery figure");

if (galleryItems.length) {
  const lightbox = document.createElement("div");
  lightbox.className = "lightbox";
  lightbox.hidden = true;
  lightbox.setAttribute("role", "dialog");
  lightbox.setAttribute("aria-modal", "true");
  lightbox.setAttribute("aria-label", "Image viewer");
  lightbox.innerHTML = `
    <button class="lightbox__close" type="button" aria-label="Close">×</button>
    <button class="lightbox__nav lightbox__prev" type="button" aria-label="Previous image">‹</button>
    <figure class="lightbox__stage">
      <img class="lightbox__img" alt="" />
      <figcaption><span class="lightbox__caption"></span><span class="lightbox__count"></span></figcaption>
    </figure>
    <button class="lightbox__nav lightbox__next" type="button" aria-label="Next image">›</button>`;
  document.body.append(lightbox);

  const lbImg = $(".lightbox__img", lightbox);
  const lbCaption = $(".lightbox__caption", lightbox);
  const lbCount = $(".lightbox__count", lightbox);
  let index = 0;
  let lastFocus = null;

  const show = (i) => {
    index = (i + galleryItems.length) % galleryItems.length;
    const img = $("img", galleryItems[index]);
    const caption = $("figcaption", galleryItems[index]);

    lbImg.classList.add("is-switching");
    const next = new Image();
    next.onload = next.onerror = () => {
      lbImg.src = img.src;
      lbImg.alt = img.alt;
      lbImg.classList.remove("is-switching");
    };
    next.src = img.src;

    lbCaption.textContent = caption ? caption.textContent : img.alt;

    // easter egg: the 18th photo is... Hangar 18
    const isEighteen = index === 17;
    lbCount.textContent = isEighteen ? "🛸 Hangar 18 🛸" : `${index + 1} / ${galleryItems.length}`;
    lbCount.classList.toggle("is-secret", isEighteen);
    if (isEighteen) unlock("eighteen");
  };

  const open = (i) => {
    lastFocus = document.activeElement;
    lightbox.hidden = false;
    document.body.style.overflow = "hidden";
    show(i);
    requestAnimationFrame(() => lightbox.classList.add("is-open"));
    $(".lightbox__close", lightbox).focus();
  };

  const close = () => {
    lightbox.classList.remove("is-open");
    document.body.style.overflow = "";
    setTimeout(() => (lightbox.hidden = true), 300);
    lastFocus?.focus();
  };

  galleryItems.forEach((fig, i) => {
    fig.tabIndex = 0;
    fig.setAttribute("role", "button");
    fig.setAttribute("aria-label", `Open image: ${$("figcaption", fig)?.textContent || i + 1}`);
    fig.addEventListener("click", () => open(i));
    fig.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open(i);
      }
    });
  });

  $(".lightbox__close", lightbox).addEventListener("click", close);
  $(".lightbox__prev", lightbox).addEventListener("click", () => show(index - 1));
  $(".lightbox__next", lightbox).addEventListener("click", () => show(index + 1));
  lightbox.addEventListener("click", (e) => {
    if (e.target === lightbox || e.target === $(".lightbox__stage", lightbox)) close();
  });

  document.addEventListener("keydown", (e) => {
    if (lightbox.hidden) return;
    if (e.key === "Escape") close();
    if (e.key === "ArrowLeft") show(index - 1);
    if (e.key === "ArrowRight") show(index + 1);
    if (e.key === "Tab") {
      // keep focus inside the viewer
      const focusables = $$("button", lightbox);
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  // swipe on touch screens
  let touchX = null;
  lightbox.addEventListener("touchstart", (e) => (touchX = e.touches[0].clientX), { passive: true });
  lightbox.addEventListener("touchend", (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1));
    touchX = null;
  });
}

/* ---------- 8. Contact form ---------- */

const form = $("#contact-form");

if (form) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const fields = {
    email: $("#email"),
    topic: $("#topic"),
    message: $("#message"),
  };
  const counter = $("#message-counter");
  const card = $("#contact-card");
  const sendBtn = $("#send-btn");
  const sent = $("#sent");
  const touched = new Set();

  const rules = {
    email: (v) => {
      if (!v.trim()) return "Please enter your email address.";
      if (!emailRegex.test(v.trim())) return "That doesn't look like a valid email address.";
      return "";
    },
    topic: (v) => {
      if (!v.trim()) return "Please select or enter a topic.";
      if (/metallica/i.test(v)) return "Nice try. That topic has been banned here since 1983.";
      return "";
    },
    message: (v) => {
      const len = v.trim().length;
      if (len < 10) return `Please write at least 10 characters (${len}/10).`;
      return "";
    },
  };

  const validateField = (name) => {
    const input = fields[name];
    const error = rules[name](input.value);
    const field = input.closest(".field");
    $(`#${name}-error`).textContent = error;
    field.classList.toggle("is-invalid", Boolean(error));
    field.classList.toggle("is-valid", !error);
    input.setAttribute("aria-invalid", String(Boolean(error)));
    return !error;
  };

  const updateCounter = () => {
    const len = fields.message.value.length;
    counter.textContent = `${len} / ${fields.message.maxLength}`;
    counter.classList.toggle("is-ok", fields.message.value.trim().length >= 10);
  };

  Object.keys(fields).forEach((name) => {
    fields[name].addEventListener("blur", () => {
      if (!fields[name].value && !touched.has(name)) return; // don't nag on an empty first pass
      touched.add(name);
      validateField(name);
    });
    fields[name].addEventListener("input", () => {
      if (touched.has(name)) validateField(name);
    });
  });

  fields.message.addEventListener("input", updateCounter);
  updateCounter();

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const results = Object.keys(fields).map((name) => {
      touched.add(name);
      return validateField(name);
    });

    if (/metallica/i.test(fields.topic.value)) {
      unlock("metallica");
    }

    const firstInvalid = Object.keys(fields).find((_, i) => !results[i]);
    if (firstInvalid) {
      fields[firstInvalid].focus();
      card.classList.remove("is-shaking");
      void card.offsetWidth; // restart the animation
      card.classList.add("is-shaking");
      return;
    }

    // fake "sending" – there is no backend for this project
    sendBtn.classList.add("is-loading");
    $(".btn__label", sendBtn).textContent = "Launching warhead…";
    await wait(1400);

    const email = fields.email.value.trim();
    const message = fields.message.value;
    let reply = "Thanks for writing. Stay heavy. 🤘";

    if (/mustaine/i.test(email)) {
      reply = "Welcome back, Dave. The guitar is where you left it. 🎸";
    }
    if (/peace\s*sells/i.test(message)) {
      reply = "…but who's buying? 💸";
      unlock("peace");
    }

    $("#sent-text").textContent = reply;
    toast("Message sent successfully!", { icon: "✅", variant: "toast--ok" });

    form.hidden = true;
    sent.hidden = false;
    sendBtn.classList.remove("is-loading");
    $(".btn__label", sendBtn).textContent = "Send message";
  });

  $("#send-another").addEventListener("click", () => {
    form.reset();
    touched.clear();
    Object.values(fields).forEach((input) => {
      input.closest(".field").classList.remove("is-valid", "is-invalid");
      input.removeAttribute("aria-invalid");
    });
    $$(".field__error", form).forEach((el) => (el.textContent = ""));
    updateCounter();
    sent.hidden = true;
    form.hidden = false;
    fields.email.focus();
  });
}

/* ---------- 9. Easter eggs & effects ---------- */

let nukeActive = false;

/* 9a. The nuke – press it three times */
const nukeBtn = $("#nuke");

if (nukeBtn) {
  let clicks = 0;
  let resetTimer;
  const warnings = ["Don't. Press. That.", "Seriously. Last warning. ☢️"];

  nukeBtn.addEventListener("click", () => {
    if (nukeActive) return;
    clicks++;
    clearTimeout(resetTimer);
    resetTimer = setTimeout(() => (clicks = 0), 6000);

    nukeBtn.classList.remove("is-armed");
    void nukeBtn.offsetWidth;
    nukeBtn.classList.add("is-armed");
    beep(300 + clicks * 200, 0.12, 0.05);

    if (clicks < 3) {
      toast(warnings[clicks - 1], { icon: "⚠️", variant: "toast--danger", duration: 2500 });
    } else {
      clicks = 0;
      launchNuke();
    }
  });
}

async function launchNuke() {
  nukeActive = true;
  setMenu(false);
  players.forEach((p) => p.audio.pause());

  const overlay = document.createElement("div");
  overlay.className = "nuke-overlay";
  overlay.setAttribute("role", "alertdialog");
  overlay.setAttribute("aria-label", "Countdown to extinction");
  overlay.innerHTML = `<div class="nuke-count"><small>Countdown to extinction</small><span class="nuke-num">3</span></div>`;
  document.body.append(overlay);

  const num = $(".nuke-num", overlay);
  for (const n of [3, 2, 1]) {
    num.textContent = n;
    num.classList.remove("pop");
    void num.offsetWidth;
    num.classList.add("pop");
    beep(n === 1 ? 1200 : 800, 0.18, 0.06);
    await wait(900);
  }

  // detonation
  overlay.classList.add("is-flash");
  overlay.innerHTML = "";
  document.documentElement.classList.add("is-shaking");
  boom();
  await wait(650);
  document.documentElement.classList.remove("is-shaking");

  // "no signal"
  overlay.classList.remove("is-flash");
  overlay.classList.add("is-dead");
  overlay.innerHTML = `
    <div class="nuke-msg">Congratulations, you successfully nuked my website. Now it's useless, thanks C:</div>
    <div class="nuke-hint">PRESS ANY KEY OR CLICK TO REBOOT</div>`;
  const stopTone = startTone();
  unlock("nuke");

  await wait(2200);
  overlay.classList.add("can-reboot");

  const reboot = async () => {
    overlay.removeEventListener("click", reboot);
    document.removeEventListener("keydown", reboot);
    stopTone();
    overlay.classList.add("is-rebooting");
    await wait(550);
    overlay.remove();
    document.documentElement.classList.add("crt-on");
    setTimeout(() => document.documentElement.classList.remove("crt-on"), 850);
    nukeActive = false;
    toast("System restored. Please don't do that again.", { icon: "🔧" });
  };

  overlay.addEventListener("click", reboot);
  document.addEventListener("keydown", reboot);
}

/* 9b. Skull rain (Konami code, all secrets found) */
function skullRain(duration = 6000, symbols = ["💀", "☢️", "🤘", "🎸"]) {
  if (reducedMotion) return;

  const canvas = document.createElement("canvas");
  canvas.className = "fx-canvas";
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");
  let W, H;

  const resize = () => {
    const dpr = window.devicePixelRatio || 1;
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize);

  const spawn = (initial) => ({
    x: Math.random() * W,
    y: initial ? -Math.random() * H : -50,
    size: 18 + Math.random() * 28,
    speed: 2 + Math.random() * 4,
    rot: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 0.12,
    sway: Math.random() * Math.PI * 2,
    symbol: symbols[Math.floor(Math.random() * symbols.length)],
  });

  const particles = Array.from({ length: 80 }, () => spawn(true));
  const start = performance.now();

  (function frame(now) {
    const elapsed = now - start;
    ctx.clearRect(0, 0, W, H);

    let alive = 0;
    particles.forEach((p) => {
      p.y += p.speed;
      p.x += Math.sin(now / 600 + p.sway) * 0.7;
      p.rot += p.spin;
      if (p.y > H + 50 && elapsed < duration) Object.assign(p, spawn(false));
      if (p.y <= H + 50) alive++;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.font = `${p.size}px serif`;
      ctx.textAlign = "center";
      ctx.fillText(p.symbol, 0, 0);
      ctx.restore();
    });

    if (alive > 0) requestAnimationFrame(frame);
    else {
      canvas.remove();
      window.removeEventListener("resize", resize);
    }
  })(start);
}

function rattleheadMode() {
  document.documentElement.classList.add("rattlehead");
  skullRain(7000);
  beep(523, 0.1, 0.05);
  setTimeout(() => beep(659, 0.1, 0.05), 110);
  setTimeout(() => beep(784, 0.25, 0.05), 220);
  toast("RATTLEHEAD MODE ACTIVATED", { icon: "💀", variant: "toast--danger" });
  setTimeout(() => document.documentElement.classList.remove("rattlehead"), 7500);
  unlock("konami");
}

/* 9c. Typed words */
function headbang() {
  toast("HEADBANG! Feel the riff.", { icon: "🤘" });
  $$(".glitch").forEach((g) => g.classList.add("is-crazy"));
  if (!reducedMotion) document.documentElement.classList.add("headbang");
  setTimeout(() => {
    document.documentElement.classList.remove("headbang");
    $$(".glitch").forEach((g) => g.classList.remove("is-crazy"));
  }, 6000);
  unlock("headbang");
}

function kickedOut() {
  beep(150, 0.4, 0.06, "sawtooth");
  toast("We don't say that word here. Dave is still upset about 1983.", { icon: "🚫", variant: "toast--danger", duration: 5000 });
  if (!reducedMotion) {
    document.documentElement.classList.add("kicked");
    setTimeout(() => document.documentElement.classList.remove("kicked"), 1850);
  }
  unlock("metallica");
}

function hangar18() {
  toast("Hangar 18: nothing to see here. Move along.", { icon: "👽", duration: 5000 });
  unlock("hangar");
  if (reducedMotion) return;

  const ufo = document.createElement("div");
  ufo.className = "ufo";
  ufo.setAttribute("aria-hidden", "true");
  ufo.innerHTML = `<div class="ufo__beam"></div><div class="ufo__victim">💀</div><div class="ufo__ship">🛸</div>`;
  document.body.append(ufo);
  setTimeout(() => ufo.remove(), 7200);
}

const KONAMI = ["arrowup", "arrowup", "arrowdown", "arrowdown", "arrowleft", "arrowright", "arrowleft", "arrowright", "b", "a"];
const WORDS = { megadeth: headbang, metallica: kickedOut, hangar: hangar18 };
let konamiPos = 0;
let typed = "";

document.addEventListener("keydown", (e) => {
  if (nukeActive || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.closest("input, textarea, select, [contenteditable]")) return;

  const key = e.key.toLowerCase();

  // Konami code
  if (key === KONAMI[konamiPos]) {
    konamiPos++;
    if (konamiPos === KONAMI.length) {
      konamiPos = 0;
      rattleheadMode();
    }
  } else {
    konamiPos = key === KONAMI[0] ? 1 : 0;
  }

  // secret words
  if (key.length === 1) {
    typed = (typed + key).slice(-12);
    for (const [word, action] of Object.entries(WORDS)) {
      if (typed.endsWith(word)) {
        typed = "";
        action();
        break;
      }
    }
  }
});

/* 9d. Leave the tab and come back */
const originalTitle = document.title;
let hiddenAt = 0;

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    hiddenAt = Date.now();
    document.title = "💀 Come back… Vic is waiting";
  } else {
    document.title = originalTitle;
    if (hiddenAt && Date.now() - hiddenAt > 3000) {
      if (!unlock("wanderer")) toast("Welcome back, soldier.", { icon: "🫡", duration: 2500 });
    }
  }
});

/* 9e. A message for whoever opens the developer console */
console.log(
  "%cMEGADETH",
  "font: 56px Impact, sans-serif; color: #ff5a1f; text-shadow: 3px 3px 0 #000, 6px 6px 0 #7a1a00; padding: 10px 0;"
);
console.log(
  "%cPeace sells... but who's buying?\n%cYou found the back door, developer. Type %cvic()%c to claim your secret.",
  "font: italic 16px Georgia, serif; color: #ffb347;",
  "font: 13px monospace; color: #bbb;",
  "font: bold 13px monospace; color: #4ade80;",
  "font: 13px monospace; color: #bbb;"
);

window.vic = function () {
  unlock("console");
  console.table(
    SECRETS.map((s) => ({ secret: found.has(s.id) ? `🏆 ${s.name}` : "🔒 ???", hint: s.hint }))
  );
  return "🤘 Stay heavy.";
};
