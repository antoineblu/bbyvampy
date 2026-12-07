// Background music: a little heart toggle. Browsers block autoplay, so the music starts
// on the visitor's first click, tap or key press, unless they muted it on an earlier visit.
const KEY = "bbyvampy:music";
const SRC = "assets/audio/heartbeat.mp3";

export function initMusic(btn) {
  if (!btn) return;
  const audio = new Audio();
  audio.preload = "none";
  audio.loop = true;
  audio.volume = 0.35;
  let wanted = localStorage.getItem(KEY) !== "off";

  const render = () => {
    const on = !audio.paused;
    btn.classList.toggle("playing", on);
    btn.setAttribute("aria-pressed", String(on));
    btn.setAttribute("aria-label", on ? "pause the music" : "play the music");
  };
  const play = () => {
    if (!audio.src) audio.src = SRC;
    audio.play().then(render, render);
  };
  const pause = () => { audio.pause(); render(); };

  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    wanted = audio.paused;
    try { localStorage.setItem(KEY, wanted ? "on" : "off"); } catch { /* private mode */ }
    wanted ? play() : pause();
  });

  const first = (e) => {
    if (btn.contains(e.target)) return;
    ["pointerdown", "keydown"].forEach((t) => window.removeEventListener(t, first, true));
    if (wanted && audio.paused) play();
  };
  ["pointerdown", "keydown"].forEach((t) => window.addEventListener(t, first, true));
  audio.addEventListener("pause", render);
  audio.addEventListener("play", render);
  render();
}
