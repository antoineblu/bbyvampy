import "./covers.js?v=10";
import { DATA } from "./data.js?v=10";
import { initHero } from "./doll.js?v=10";
import { initTrail, burstAt, confettiBurst } from "./fx.js?v=10";
import { initMusic } from "./music.js?v=10";

const $ = (id) => document.getElementById(id);
const WEIGHTS = { UR: 1, SSR: 3, SR: 8, R: 12 };
const FALLBACK_COLORS = ["#ffc9d6", "#fff6ee"];
const DEVICE_KEY = "bbyvampy:device";
const PULLED_KEY = "bbyvampy:pulled";
const PULLED_MSG = "you already got your sticker ♡ one per cutie";

const getCookie = (name) => {
  const parts = document.cookie ? document.cookie.split("; ") : [];
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    if (part.slice(0, idx) === name) return decodeURIComponent(part.slice(idx + 1));
  }
  return "";
};

const setCookie = (name, value) => {
  document.cookie = `${name}=${encodeURIComponent(value)}; max-age=315360000; path=/; SameSite=Lax`;
};

function getDeviceId() {
  try {
    const stored = localStorage.getItem(DEVICE_KEY);
    if (stored) return stored;
  } catch {
    /* storage unavailable */
  }
  const fromCookie = getCookie("bbyvampy_device");
  if (fromCookie) {
    try {
      localStorage.setItem(DEVICE_KEY, fromCookie);
    } catch {
      /* storage unavailable */
    }
    return fromCookie;
  }
  const id = globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);
  try {
    localStorage.setItem(DEVICE_KEY, id);
  } catch {
    /* storage unavailable */
  }
  setCookie("bbyvampy_device", id);
  return id;
}

const isPulled = () => {
  try {
    if (localStorage.getItem(PULLED_KEY) === "1") return true;
  } catch {
    /* storage unavailable */
  }
  return getCookie("bbyvampy_pulled") === "1";
};

const markPulled = () => {
  try {
    localStorage.setItem(PULLED_KEY, "1");
  } catch {
    /* storage unavailable */
  }
  setCookie("bbyvampy_pulled", "1");
};

function buildShelves() {
  const root = $("shelves");
  if (!root) return;
  for (const shelf of DATA.shelves ?? []) {
    const section = document.createElement("section");
    section.className = "shelf";
    if (shelf.id) section.dataset.shelf = shelf.id;
    const h3 = document.createElement("h3");
    h3.className = "ribbon-tag";
    h3.textContent = shelf.title + (shelf.count ? ` · ${shelf.count}` : "");
    section.appendChild(h3);
    if (shelf.rarity) {
      const tag = document.createElement("span");
      tag.className = "badge";
      tag.textContent = shelf.rarity;
      h3.appendChild(tag);
    }
    const cards = document.createElement("div");
    cards.className = "cards";
    section.appendChild(cards);
    let first = true;
    for (const item of shelf.items ?? []) {
      const card = document.createElement("article");
      card.className = "sticker";
      if (shelf.id === "stars" && first) card.classList.add("featured");
      first = false;
      card.dataset.title = item.title ?? "";
      const [a, b] = item.colors ?? FALLBACK_COLORS;
      card.style.setProperty("--c1", a);
      card.style.setProperty("--c2", b);
      const tape = document.createElement("span");
      tape.className = "tape";
      const cover = document.createElement("img");
      cover.className = "cover";
      cover.loading = "lazy";
      cover.decoding = "async";
      cover.alt = "";
      const emoji = document.createElement("span");
      emoji.className = "emoji";
      emoji.textContent = item.emoji ?? "";
      const title = document.createElement("span");
      title.className = "sticker-title";
      title.textContent = item.title ?? "";
      card.append(tape, cover, emoji, title);
      cards.appendChild(card);
    }
    root.appendChild(section);
  }
  root.addEventListener("pointerover", (e) => {
    const card = e.target?.closest?.(".sticker");
    if (!card || card.contains(e.relatedTarget)) return;
    const r = card.getBoundingClientRect();
    burstAt(r.left + r.width / 2, r.top + r.height / 2, 4);
  });
}

function pickWeightedDeterministic(pool, seed) {
  const total = pool.reduce((s, it) => s + (WEIGHTS[it.rarity] ?? 1), 0);
  let t = seed >>> 0;
  t += 0x6D2B79F5;
  let z = Math.imul(t ^ (t >>> 15), t | 1);
  z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
  const r = ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  let roll = r * total;
  for (const it of pool) {
    roll -= WEIGHTS[it.rarity] ?? 1;
    if (roll <= 0) return it;
  }
  return pool[pool.length - 1];
}

function wireGacha() {
  const btn = $("crank-btn");
  const capsule = $("capsule");
  const result = $("gacha-result");
  const pullsEl = $("pull-count");
  const card = document.querySelector(".result-card");
  if (card) card.hidden = true;
  const badge = card?.querySelector(".badge");
  if (!btn) return;
  const pool = (DATA.shelves ?? []).flatMap((s) =>
    (s.items ?? []).map((item) => ({ ...item, rarity: s.rarity })),
  );
  if (!pool.length) return;
  const emoji = card?.querySelector(".emoji");
  const cover = card?.querySelector("img.cover");
  const reducedMotion = () =>
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dome = () => document.querySelectorAll(".gacha-svg .cap");
  const showResult = (won, animate = true) => {
    if (card) {
      card.hidden = false;
      const [a, b] = won.colors ?? FALLBACK_COLORS;
      card.style.setProperty("--c1", a);
      card.style.setProperty("--c2", b);
      if (cover) {
        const src = won.cover || "";
        card.classList.toggle("has-cover", !!src);
        cover.classList.toggle("loaded", !!src);
        cover.style.opacity = src ? "1" : "0";
        if (src) cover.src = src; else cover.removeAttribute("src");
      }
      if (emoji) emoji.textContent = won.emoji ?? "🎀";
      if (badge) badge.textContent = won.rarity ?? "surprise ♡";
      if (animate && !reducedMotion()) {
        card.style.animation = "pop-open .35s ease";
        card.addEventListener("animationend", () => (card.style.animation = ""), {
          once: true,
        });
      }
      if (animate) confettiBurst(card);
    } else if (animate && capsule) {
      confettiBurst(capsule);
    }
    if (result) result.textContent = won.title;
  };
  const lockAfterPull = () => {
    btn.disabled = true;
    if (pullsEl) pullsEl.textContent = PULLED_MSG;
  };
  let seed = 5381;
  for (const ch of getDeviceId()) seed = ((seed << 5) + seed + ch.charCodeAt(0)) >>> 0;
  const won = pickWeightedDeterministic(pool, seed);
  if (isPulled()) {
    showResult(won, false);
    lockAfterPull();
    return;
  }
  const resetGacha = () => {
    dome().forEach((c) => c.classList.remove("jiggle"));
    btn.classList.remove("spun");
    if (capsule) {
      capsule.classList.remove("open", "wobble");
      capsule.style.animation = "";
    }
    if (card) card.style.animation = "";
  };
  btn.addEventListener("click", () => {
    if (btn.disabled) return;
    btn.disabled = true;
    resetGacha();
    if (reducedMotion()) {
      capsule?.removeAttribute("hidden");
      showResult(won, false);
      markPulled();
      lockAfterPull();
      return;
    }
    const caps = dome();
    caps.forEach((c) => c.classList.add("jiggle"));
    void btn.offsetWidth;
    btn.classList.add("spun");
    btn.addEventListener("animationend", () => btn.classList.remove("spun"), {
      once: true,
    });
    if (capsule) {
      capsule.removeAttribute("hidden");
      capsule.style.animation = "drop .5s ease";
    }
    setTimeout(() => {
      caps.forEach((c) => c.classList.remove("jiggle"));
      if (capsule) {
        capsule.style.animation = "";
        capsule.classList.add("wobble");
      }
    }, 500);
    setTimeout(() => {
      if (capsule) {
        capsule.classList.remove("wobble");
        capsule.classList.add("open");
      }
    }, 900);
    setTimeout(() => {
      showResult(won);
      markPulled();
      lockAfterPull();
    }, 1250);
  });
}

// Live name, icon and member counts from Discord's public invite endpoint (CORS-enabled).
// The card ships with static values, so a failed fetch just leaves those.
async function loadDiscord() {
  const code = DATA.profile?.discord?.invite;
  if (!code) return;
  try {
    const r = await fetch(`https://discord.com/api/v9/invites/${code}?with_counts=true`);
    if (!r.ok) return;
    const j = await r.json();
    const g = j.guild || {};
    if (g.name) $("dc-name").textContent = g.name;
    if (g.icon) {
      const ext = g.icon.startsWith("a_") ? "gif" : "png";
      $("dc-icon").src = `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.${ext}?size=128`;
    }
    const n = (v) => Number(v).toLocaleString("en");
    if (j.approximate_presence_count != null) $("dc-online").textContent = `${n(j.approximate_presence_count)} online`;
    if (j.approximate_member_count != null) $("dc-members").textContent = `${n(j.approximate_member_count)} members`;
  } catch {
    /* keep the static card */
  }
}

async function boot() {
  initTrail($("trail"));
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let hero = null;
  try {
    const canvas = $("doll-canvas");
    if (canvas) hero = await initHero(canvas);
  } catch {
    $("webgl-fallback")?.removeAttribute("hidden");
  }

  if (reducedMotion) {
    hero?.setReducedMotion(true);
  }

  $("compare-btn")?.addEventListener("click", () => {
    $("cabinet")?.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
    });
  });

  loadDiscord();
  initMusic($("music-btn"));
  buildShelves();
  wireGacha();

  document.querySelectorAll(".links [data-link]").forEach((a) => {
    const url = DATA.profile?.links?.[a.dataset.link];
    if (url) a.href = url;
    else { a.classList.add("soon"); a.removeAttribute("target"); a.title = "coming soon ♡"; a.addEventListener("click", (e) => e.preventDefault()); }
  });
  $("loading")?.setAttribute("hidden", "");
}

if (document.readyState === "loading")
  document.addEventListener("DOMContentLoaded", boot);
else boot();
