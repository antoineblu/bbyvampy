import "./covers.js";
import { DATA } from "./data.js";
import { initHero, initBusts, makeThumb } from "./doll.js";
import { initTrail, burstAt, confettiBurst } from "./fx.js";

const $ = (id) => document.getElementById(id);
const WEIGHTS = { UR: 1, SSR: 3, SR: 8, R: 12 };
const PULLS_KEY = "bbyvampy:pulls";
const BITES_KEY = "bbyvampy:bites";
const FALLBACK_COLORS = ["#ffc9d6", "#fff6ee"];

const loadJSON = (key, fallback) => {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v ?? fallback;
  } catch {
    return fallback;
  }
};

const saveJSON = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
};

function setMoodUI(i) {
  const mood = DATA.moods?.[i];
  const name = $("mood-name");
  const status = $("mood-status");
  if (name && mood) name.textContent = mood.id ?? "";
  if (status && mood) status.textContent = mood.status ?? "";
  document.querySelectorAll("#lockets .locket").forEach((b) => {
    const on = Number(b.dataset.mood) === i;
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", String(on));
  });
}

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

function pickWeighted(pool) {
  const total = pool.reduce((s, it) => s + (WEIGHTS[it.rarity] ?? 1), 0);
  let roll = Math.random() * total;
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
  const renderPulls = () =>
    pullsEl && (pullsEl.textContent = `pulls: ${loadJSON(PULLS_KEY, 0)} ♡`);
  renderPulls();
  const emoji = card?.querySelector(".emoji");
  const cover = card?.querySelector("img.cover");
  const reducedMotion = () =>
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dome = () => document.querySelectorAll(".gacha-svg .cap");
  const showResult = (won) => {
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
      if (!reducedMotion()) {
        card.style.animation = "pop-open .35s ease";
        card.addEventListener("animationend", () => (card.style.animation = ""), {
          once: true,
        });
      }
      confettiBurst(card);
    } else if (capsule) {
      confettiBurst(capsule);
    }
    if (result) result.textContent = won.title;
    saveJSON(PULLS_KEY, loadJSON(PULLS_KEY, 0) + 1);
    renderPulls();
  };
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
    const won = pickWeighted(pool);
    if (reducedMotion()) {
      capsule?.removeAttribute("hidden");
      showResult(won);
      btn.disabled = false;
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
      btn.disabled = false;
    }, 1250);
  });
}

function renderBites() {
  const box = $("bites");
  if (!box) return;
  box.textContent = "";
  for (const bite of loadJSON(BITES_KEY, [])) {
    const s = document.createElement("span");
    s.className = "bite";
    s.textContent = `♡ ${bite.n}`;
    s.style.transform = `rotate(${(Math.random() * 8 - 4).toFixed(1)}deg)`;
    box.appendChild(s);
  }
}

function wireGuestbook() {
  renderBites();
  $("bite-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $("bite-name");
    const value = input?.value.trim().slice(0, 12);
    if (!value) return;
    const bites = loadJSON(BITES_KEY, []);
    bites.push({ n: value });
    saveJSON(BITES_KEY, bites);
    renderBites();
    const r = e.target.getBoundingClientRect?.();
    if (r) burstAt(r.left + r.width / 2, r.top, 8);
    e.target.reset();
  });
}

async function loadThumbs() {
  const jobs = [
    ["mini-1", "assets/models/small-figure-1.glb", 300],
    ["mini-2", "assets/models/small-figure-2.glb", 300],
    ["avatar", "assets/models/head-1.glb", 240],
  ];
  for (const [id, url, size] of jobs) {
    try {
      const el = $(id);
      if (!el) continue;
      const src = await makeThumb(url, size);
      if (src) {
        el.src = src;
        el.style.display = "";
      }
    } catch {
      /* leave inline SVG fallback */
    }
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

  let open = false;
  const unbox = $("unbox-btn");
  unbox?.addEventListener("click", () => {
    hero?.toggleBox?.();
    open = !open;
    unbox.textContent = open ? "close ♡" : "unbox ♡";
  });

  let busts = null;
  try {
    const canvas = $("bust-canvas");
    if (canvas) {
      busts = await initBusts(canvas);
      document.querySelectorAll("#lockets .locket").forEach((btn, idx) => {
        btn.addEventListener("click", (e) => {
          const i = Number(btn.dataset.mood ?? idx);
          busts?.setMood(i);
          setMoodUI(i);
          burstAt(e.clientX, e.clientY, 6);
        });
      });
      const def = 2;
      busts?.setMood(def);
      setMoodUI(def);
    }
  } catch {
    /* busts optional */
  }

  if (reducedMotion) {
    hero?.setReducedMotion(true);
    busts?.setReducedMotion(true);
  }

  const follow = $("follow-btn");
  for (const evt of ["mouseenter", "click"]) {
    follow?.addEventListener(evt, (e) => {
      window.dispatchEvent(new CustomEvent("bby:follow"));
      burstAt(e.clientX, e.clientY, 6);
    });
  }
  $("compare-btn")?.addEventListener("click", () => {
    $("cabinet")?.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
    });
  });

  buildShelves();
  wireGacha();
  wireGuestbook();
  loadThumbs();

  const now = $("now-reading");
  if (now && DATA.profile?.nowReading)
    now.textContent = `now reading: ${DATA.profile.nowReading} ♡ `.repeat(4);
  $("loading")?.setAttribute("hidden", "");
}

if (document.readyState === "loading")
  document.addEventListener("DOMContentLoaded", boot);
else boot();
