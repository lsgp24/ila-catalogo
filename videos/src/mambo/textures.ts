// Texturas procedurales (sin archivos externos, siempre iguales en cada render).
import * as THREE from "three";

const prng = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
};

// Líneas de capa de PLA (0,2 mm) con microdefectos.
export const makeLayerBump = () => {
  const [c, g] = canvas(64, 2048);
  const r = prng(7);
  const layerPx = 6.6;
  for (let y = 0; y < 2048; y++) {
    const wobble = (r() - 0.5) * 0.25;
    const s = 0.5 + 0.5 * Math.cos(((y / layerPx) * Math.PI * 2) + wobble);
    const base = 70 + s * 150;
    for (let x = 0; x < 64; x += 4) {
      const n = (r() - 0.5) * 18;
      g.fillStyle = `rgb(${base + n},${base + n},${base + n})`;
      g.fillRect(x, y, 4, 1);
    }
  }
  // costura de capa (z-seam) y alguna gotita
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.3})`;
    g.beginPath();
    g.arc(r() * 64, r() * 2048, 0.8 + r() * 1.5, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

// Madera clara (fresno/pino) con vetas.
export const makeWood = () => {
  const [c, g] = canvas(1024, 1024);
  const r = prng(21);
  const img = g.createImageData(1024, 1024);
  const offs: number[] = [];
  for (let i = 0; i < 64; i++) offs.push(r());
  for (let y = 0; y < 1024; y++) {
    for (let x = 0; x < 1024; x++) {
      const k = Math.floor(y / 16) % 64;
      const warp = Math.sin(y * 0.012 + offs[k] * 6) * 14 + Math.sin(y * 0.05) * 3;
      const ring = Math.sin((x + warp) * 0.09 + Math.sin(x * 0.004) * 6);
      const fine = Math.sin((x + warp * 0.5) * 0.9) * 0.5;
      const v = 0.5 + 0.35 * ring + 0.08 * fine + (r() - 0.5) * 0.06;
      const i = (y * 1024 + x) * 4;
      img.data[i] = 214 + v * 26;
      img.data[i + 1] = 176 + v * 24;
      img.data[i + 2] = 128 + v * 20;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
};

// Desvanecido del borde de la mesa para fundirla con el fondo desenfocado.
export const makeRadialAlpha = (inner = 0.18, outer = 0.5) => {
  const [c, g] = canvas(512, 512);
  const grd = g.createRadialGradient(256, 256, 512 * inner, 256, 256, 512 * outer);
  grd.addColorStop(0, "#fff");
  grd.addColorStop(1, "#000");
  g.fillStyle = grd;
  g.fillRect(0, 0, 512, 512);
  return new THREE.CanvasTexture(c);
};

// Cama de impresión PEI texturada (dorada oscura con granulado).
export const makePEI = () => {
  const [c, g] = canvas(512, 512);
  const r = prng(3);
  g.fillStyle = "#3a2c18";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26000; i++) {
    const v = r();
    g.fillStyle = v > 0.5 ? `rgba(200,160,90,${r() * 0.35})` : `rgba(10,8,5,${r() * 0.5})`;
    g.fillRect(r() * 512, r() * 512, 1 + r() * 1.5, 1 + r() * 1.5);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  return t;
};

// Mancha suave para vapor.
export const makeSoft = () => {
  const [c, g] = canvas(128, 128);
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(255,255,255,0.9)");
  grd.addColorStop(0.4, "rgba(255,255,255,0.35)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
};
