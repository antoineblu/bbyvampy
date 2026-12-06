import { DATA } from "./data.js";

const CACHE_KEY = "bbyvampy:covers:v1";

if (typeof localStorage !== "undefined") localStorage.removeItem(CACHE_KEY);

const allItems = () => (DATA.shelves ?? []).flatMap((s) => s.items ?? []);
const byTitle = (title) => allItems().find((i) => i.title === title);
const isURL = (v) => typeof v === "string" && /^https:\/\//.test(v);

function show(img, url) {
  if (!isURL(url)) return;
  img.style.transition = "opacity .4s ease";
  img.style.opacity = "0";
  img.onload = () => {
    img.onload = null;
    img.onerror = null;
    img.classList.add("loaded");
    img.closest("article.sticker")?.classList.add("has-cover");
    img.style.opacity = "1";
  };
  img.onerror = () => {
    if (!img.dataset.fbk && img.src.includes("library_600x900_2x.jpg")) {
      img.dataset.fbk = "1";
      img.src = img.src.replace("library_600x900_2x.jpg", "header.jpg");
      return;
    }
    img.onload = null;
    img.onerror = null;
    img.remove();
  };
  img.src = url;
}

function fillCard(card) {
  const title =
    card.dataset.title ?? card.querySelector(".sticker-title")?.textContent?.trim();
  if (!title || card.dataset.coverFilled === title) return;
  const item = byTitle(title);
  if (!item) return;
  if (item.color) card.style.setProperty("--glow", item.color);
  if (!isURL(item.cover)) return;
  const img = card.querySelector("img.cover");
  if (!img) return;
  show(img, item.cover);
  card.dataset.coverFilled = title;
}

function fillNowReading() {
  const nr = document.getElementById("now-reading-cover");
  if (!nr || nr.dataset.coverFilled) return;
  const src = DATA.profile?.nowReadingCover;
  if (!isURL(src)) return;
  show(nr, src);
  nr.dataset.coverFilled = "1";
}

export function refreshCovers() {
  if (typeof document === "undefined") return;
  document.querySelectorAll("article.sticker[data-title]").forEach(fillCard);
  fillNowReading();
}

if (typeof document !== "undefined") {
  refreshCovers();
  const observer = new MutationObserver(() => refreshCovers());
  observer.observe(document.documentElement, { childList: true, subtree: true });
}
