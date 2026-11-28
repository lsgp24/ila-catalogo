// Geometría del tubito (personaje provisorio, reemplazable por el STL real).
import * as THREE from "three";

// Perfil de revolución: [radio, altura]. Altura total ~1,74 (≈ 6 cm reales).
const CTRL: [number, number][] = [
  [0.0, 0.0],
  [0.5, 0.0],
  [0.56, 0.03],
  [0.55, 0.1],
  [0.5, 0.17],
  [0.48, 0.35],
  [0.475, 0.9],
  [0.465, 1.2],
  [0.43, 1.42],
  [0.34, 1.6],
  [0.2, 1.71],
  [0.0, 1.745],
];

export const PROFILE: THREE.Vector2[] = new THREE.SplineCurve(
  CTRL.map(([x, y]) => new THREE.Vector2(x, y)),
)
  .getPoints(140)
  .map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
PROFILE[0].set(0, 0);
PROFILE[PROFILE.length - 1].set(0, 1.745);

export const HEIGHT = 1.745;

export const radiusAt = (y: number) => {
  if (y <= 0) return PROFILE[1].x;
  for (let i = 1; i < PROFILE.length; i++) {
    const a = PROFILE[i - 1];
    const b = PROFILE[i];
    if (y >= Math.min(a.y, b.y) && y <= Math.max(a.y, b.y) && a.y !== b.y) {
      const k = (y - a.y) / (b.y - a.y);
      return a.x + (b.x - a.x) * k;
    }
  }
  return 0;
};

export const EYE_Y = 1.18;
export const EYE_X = 0.17;
export const EYE_R = 0.13;
export const EYE_Z = Math.sqrt(radiusAt(EYE_Y) ** 2 - EYE_X ** 2) - 0.045;
export const MOUTH_Y = 0.97;

// Tubo fino a lo largo de una lista de puntos (para el boceto luminoso).
export const strokeGeometry = (pts: THREE.Vector3[], radius: number, closed = false) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), Math.max(32, pts.length * 2), radius, 6, closed);

export const meridian = (angle: number, scale = 1.004) =>
  PROFILE.filter((_, i) => i % 2 === 0).map(
    (p) => new THREE.Vector3(Math.sin(angle) * p.x * scale, p.y, Math.cos(angle) * p.x * scale),
  );

export const parallel = (y: number, scale = 1.004) => {
  const r = radiusAt(y) * scale;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r));
  }
  return pts;
};

export const circle = (cx: number, cy: number, cz: number, r: number) => {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    pts.push(new THREE.Vector3(cx + Math.cos(a) * r, cy + Math.sin(a) * r, cz));
  }
  return pts;
};
