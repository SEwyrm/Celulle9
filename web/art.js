// Textures et visages dessinés au canvas : tout est original et généré au chargement.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, repeat = true) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function grain(g, w, h, n, a) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = Math.random() < .5 ? `rgba(0,0,0,${a})` : `rgba(255,240,210,${a * .5})`;
    g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3);
  }
}
function stains(g, w, h, n) {
  for (let i = 0; i < n; i++) {
    const x = Math.random() * w, y = Math.random() * h, r = 15 + Math.random() * 60, s = g.createRadialGradient(x, y, 0, x, y, r);
    s.addColorStop(0, 'rgba(20,12,4,.28)'); s.addColorStop(1, 'rgba(20,12,4,0)');
    g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
export function wallpaper(base, motif) {
  const [c, g] = canvas(256, 512); g.fillStyle = base; g.fillRect(0, 0, 256, 512);
  g.fillStyle = motif;
  for (let x = 0; x < 256; x += 64) {
    g.fillRect(x, 0, 6, 512);
    for (let y = 20; y < 512; y += 72) { g.beginPath(); g.ellipse(x + 35, y, 9, 20, 0, 0, 7); g.fill(); g.fillRect(x + 21, y - 2, 28, 4); }
  }
  grain(g, 256, 512, 5000, .18); stains(g, 256, 512, 9);
  return tex(c);
}
export function planks(a, b) {
  const [c, g] = canvas(512, 512);
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? a : b; g.fillRect(i * 64, 0, 64, 512);
    g.fillStyle = '#0008'; g.fillRect(i * 64, 0, 2, 512); g.fillRect(i * 64, (i * 197) % 512, 64, 3);
    for (let k = 0; k < 14; k++) { g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(i * 64 + Math.random() * 60, Math.random() * 512, 1, 40 + Math.random() * 120); }
  }
  grain(g, 512, 512, 4000, .15); return tex(c);
}
export function tiles(a, b) {
  const [c, g] = canvas(256, 256);
  for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? a : b; g.fillRect(x * 64, y * 64, 64, 64); }
  grain(g, 256, 256, 2500, .2); stains(g, 256, 256, 6); return tex(c);
}
export function stone() {
  const [c, g] = canvas(256, 256); g.fillStyle = '#1b1a18'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 42) for (let x = (y / 42 % 2) * -32; x < 256; x += 64) {
    const v = 45 + Math.random() * 30 | 0; g.fillStyle = `rgb(${v},${v - 3},${v - 8})`; g.fillRect(x + 3, y + 3, 58, 36);
  }
  grain(g, 256, 256, 3500, .3); stains(g, 256, 256, 7); return tex(c);
}
export function sheet(w, h, draw) { const [c, g] = canvas(w, h); draw(g, w, h); return tex(c, false); }

export function clockFace(h, m) {
  return sheet(256, 256, g => {
    g.fillStyle = '#d8ccab'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill();
    g.fillStyle = '#231c14'; g.font = '22px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI * 2; g.fillText(i, 128 + Math.sin(a) * 100, 128 - Math.cos(a) * 100); }
    g.strokeStyle = '#17110c'; g.lineCap = 'round';
    for (const [f, len, wdt] of [[(h % 12 + m / 60) / 12, 55, 9], [m / 60, 86, 5]]) {
      const a = f * Math.PI * 2; g.lineWidth = wdt; g.beginPath(); g.moveTo(128, 128);
      g.lineTo(128 + Math.sin(a) * len, 128 - Math.cos(a) * len); g.stroke();
    }
  });
}
export function portrait(seed, scratched) {
  return sheet(256, 320, (g, w, h) => {
    const bg = g.createRadialGradient(128, 120, 10, 128, 160, 220); bg.addColorStop(0, '#6a5b42'); bg.addColorStop(1, '#17130e');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = ['#241a14', '#3a2a1c', '#15100d'][seed % 3];
    g.beginPath(); g.ellipse(128, 130, 62 + seed * 5 % 20, 80, 0, 0, 7); g.fill();
    g.fillStyle = '#b79c7e'; g.beginPath(); g.ellipse(128, 138, 45, 60, 0, 0, 7); g.fill();
    g.fillStyle = '#2a2430'; g.beginPath(); g.ellipse(128, 310, 95, 95, 0, 0, 7); g.fill();
    g.fillStyle = '#1b1410'; for (const x of [110, 146]) { g.beginPath(); g.ellipse(x, 128, 7, 4, 0, 0, 7); g.fill(); }
    g.strokeStyle = '#5c3b30'; g.lineWidth = 3; g.beginPath(); g.moveTo(112, 170); g.quadraticCurveTo(128, 176, 144, 170); g.stroke();
    if (scratched) { g.strokeStyle = '#0c0806'; g.lineWidth = 4; for (let i = 0; i < 40; i++) { g.beginPath(); g.moveTo(80 + Math.random() * 96, 85 + Math.random() * 100); g.lineTo(80 + Math.random() * 96, 85 + Math.random() * 100); g.stroke(); } }
    grain(g, w, h, 2500, .2);
  });
}
// Le visage de « Celle qui imite » (création originale).
export function drawFace(g, w, h) {
  g.clearRect(0, 0, w, h);
  g.save(); g.scale(w / 512, h / 512);
  const skin = g.createRadialGradient(256, 230, 30, 256, 260, 230);
  skin.addColorStop(0, '#d9d6c9'); skin.addColorStop(.6, '#8f8d80'); skin.addColorStop(1, '#1b1b18');
  g.fillStyle = skin; g.beginPath(); g.ellipse(256, 262, 140, 215, 0, 0, 7); g.fill();
  for (const [x, rx, ry] of [[198, 38, 46], [318, 44, 56]]) {
    const s = g.createRadialGradient(x, 215, 4, x, 215, ry); s.addColorStop(0, '#000'); s.addColorStop(.7, '#050302'); s.addColorStop(1, 'rgba(20,8,6,0)');
    g.fillStyle = s; g.beginPath(); g.ellipse(x, 215, rx, ry, 0, 0, 7); g.fill();
    g.fillStyle = '#f5efe0'; g.beginPath(); g.arc(x + 4, 218, 5, 0, 7); g.fill();
  }
  g.fillStyle = '#060303'; g.beginPath(); g.ellipse(260, 370, 45, 88, .05, 0, 7); g.fill();
  g.strokeStyle = '#1a1210'; g.lineWidth = 2;
  for (let i = 0; i < 26; i++) { let x = 130 + Math.random() * 250, y = 80 + Math.random() * 300; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += Math.random() * 24 - 12; y += Math.random() * 22; g.lineTo(x, y); } g.stroke(); }
  g.strokeStyle = '#070605';
  for (let i = 0; i < 190; i++) {
    const side = i % 2 ? 1 : -1, x = 256 + side * Math.random() * 90;
    g.lineWidth = 1 + Math.random() * 4; g.beginPath(); g.moveTo(x, 50 + Math.random() * 40);
    g.bezierCurveTo(x + side * 100, 90, x + side * (60 + Math.random() * 130), 280, x + side * (50 + Math.random() * 120), 512); g.stroke();
  }
  g.restore();
}
