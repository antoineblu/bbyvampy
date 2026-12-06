const GLYPHS = ["♥", "♡", "✦", "⋆", "✧"];
const COLORS = ["#ff6fa5", "#ff9ec4", "#c9a7ff", "#ffe066", "#8be9ff"];

const reduced = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

export function initTrail(canvas) {
  if (!canvas || reduced()) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  Object.assign(canvas.style, {
    position: "fixed",
    inset: "0",
    pointerEvents: "none",
    zIndex: "60",
  });
  const fit = () => {
    canvas.width = innerWidth;
    canvas.height = innerHeight;
  };
  fit();
  addEventListener("resize", fit);
  const parts = [];
  let px = 0;
  let py = 0;
  let queued = false;
  addEventListener(
    "pointermove",
    (e) => {
      px = e.clientX;
      py = e.clientY;
      queued = true;
    },
    { passive: true },
  );
  const tick = () => {
    if (queued) {
      queued = false;
      parts.push({
        x: px + (Math.random() * 16 - 8),
        y: py + (Math.random() * 10 - 4),
        s: 8 + Math.random() * 10,
        vx: Math.random() * 0.8 - 0.4,
        vy: 0.4 + Math.random() * 0.9,
        life: 1,
        decay: 0.015 + Math.random() * 0.02,
        g: GLYPHS[(Math.random() * GLYPHS.length) | 0],
        c: COLORS[(Math.random() * COLORS.length) | 0],
      });
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.x += p.vx;
      p.y -= p.vy;
      p.life -= p.decay;
      if (p.life <= 0) {
        parts.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.max(p.life, 0);
      ctx.fillStyle = p.c;
      ctx.font = `${p.s}px serif`;
      ctx.fillText(p.g, p.x, p.y);
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

export function burstAt(x, y, n = 8) {
  if (typeof x !== "number" || typeof y !== "number") return;
  if (reduced()) return;
  for (let i = 0; i < n; i++) {
    const s = document.createElement("span");
    s.textContent = Math.random() < 0.6 ? "♥" : "✦";
    Object.assign(s.style, {
      position: "fixed",
      left: `${x}px`,
      top: `${y}px`,
      pointerEvents: "none",
      zIndex: "70",
      color: COLORS[(Math.random() * COLORS.length) | 0],
      fontSize: `${10 + Math.random() * 14}px`,
    });
    document.body.appendChild(s);
    const dx = Math.random() * 90 - 45;
    const dy = -30 - Math.random() * 70;
    s.animate(
      [
        { transform: "translate(0,0) scale(1)", opacity: 1 },
        { transform: `translate(${dx}px,${dy}px) scale(0.4)`, opacity: 0 },
      ],
      { duration: 700 + Math.random() * 400, easing: "cubic-bezier(.2,.7,.3,1)" },
    ).onfinish = () => s.remove();
  }
}

export function confettiBurst(el) {
  if (!el || reduced()) return;
  if (getComputedStyle(el).position === "static") el.style.position = "relative";
  for (let i = 0; i < 24; i++) {
    const s = document.createElement("span");
    s.textContent = ["♥", "♡", "✦", "⋆"][i % 4];
    Object.assign(s.style, {
      position: "absolute",
      left: "50%",
      top: "50%",
      pointerEvents: "none",
      zIndex: "5",
      color: COLORS[i % COLORS.length],
      fontSize: `${10 + Math.random() * 12}px`,
    });
    el.appendChild(s);
    const a = Math.random() * Math.PI * 2;
    const d = 40 + Math.random() * 90;
    s.animate(
      [
        { transform: "translate(-50%,-50%) scale(1)", opacity: 1 },
        {
          transform: `translate(${Math.cos(a) * d - 8}px,${Math.sin(a) * d - 8}px) rotate(${(Math.random() * 360) | 0}deg) scale(0.3)`,
          opacity: 0,
        },
      ],
      { duration: 800 + Math.random() * 500, easing: "cubic-bezier(.2,.7,.3,1)" },
    ).onfinish = () => s.remove();
  }
}
