import React, {useEffect, useRef} from 'react';

// Hero background: a faint bundle of seven thin lines crossing the hero diagonally, edge to edge,
// bent by a very slow travelling wave (one wave every 30 s). Six lines are ink, one is the logo's
// dark red. Sits under the text and the showreel. Draws at ~25 fps only while the hero is on screen
// and the tab is visible; with reduced motion it is drawn once and stays still.
const BUNDLE = {
  angle: -24,          // degrees from horizontal
  center: [0.56, 0.52], // where the bundle crosses, as a share of the hero's width and height
  lines: 7,
  gap: 48,             // px between lines (never under 45)
  amp: 22,             // px of wave height
  wave: 980,           // px wavelength along the bundle
  period: 30,          // seconds per wave
  alpha: 0.075,
  accent: 4,           // index of the red line
};
const INK = '23,24,23';
const RED = '110,0,0';

export default function HeroWaves() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;
    let onScreen = true;

    const draw = (now) => {
      const t = now / 1000;
      ctx.clearRect(0, 0, width, height);
      const b = BUNDLE;
      const a = (b.angle * Math.PI) / 180;
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      const nx = -dy;
      const ny = dx;
      const cx = b.center[0] * width;
      const cy = b.center[1] * height;
      const half = Math.hypot(width, height) * 0.75;
      const ease = Math.min(1, Math.max(0.7, width / 1200)); // a gentler wave on phones, same gaps
      const mid = ((b.lines - 1) * b.gap) / 2;
      const speed = (2 * Math.PI) / b.period;
      ctx.lineWidth = 1;
      for (let i = 0; i < b.lines; i += 1) {
        const red = i === b.accent;
        ctx.strokeStyle = `rgba(${red ? RED : INK},${red ? b.alpha * 2.2 : b.alpha})`;
        ctx.beginPath();
        for (let s = -half; s <= half; s += 14) {
          const offset = i * b.gap - mid + b.amp * ease * Math.sin((2 * Math.PI * s) / b.wave + i * 0.18 + t * speed);
          const x = cx + dx * s + nx * offset;
          const y = cy + dy * s + ny * offset;
          if (s === -half) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    };

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(performance.now());
    };

    const loop = (now) => {
      frame = requestAnimationFrame(loop);
      if (!onScreen || document.hidden || now - last < 40) return;
      last = now;
      draw(now);
    };

    const sizeObserver = new ResizeObserver(resize);
    sizeObserver.observe(canvas);
    const viewObserver = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; });
    viewObserver.observe(canvas);
    resize();
    if (!reduce) frame = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(frame); sizeObserver.disconnect(); viewObserver.disconnect(); };
  }, []);

  return <canvas className="hero-waves" ref={canvasRef} aria-hidden="true" />;
}
