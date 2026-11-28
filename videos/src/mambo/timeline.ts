// Línea de tiempo de "Nace un tubito".
// Cada corte define dónde empieza cada fase (en segundos).
export type Cut = "20" | "10";
export type Phase = "drop" | "sketch" | "print" | "paint" | "wink";

export const PHASES: Phase[] = ["drop", "sketch", "print", "paint", "wink"];

// [gota, boceto, impresión, pintado, guiño, fin]
export const BOUNDS: Record<Cut, number[]> = {
  "20": [0, 1, 6, 12, 17, 20],
  "10": [0, 1, 3, 6, 8, 10],
};

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = (v: number) => {
  const x = clamp(v);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
export const easeOut = (v: number) => 1 - Math.pow(1 - clamp(v), 3);
export const range = (t: number, a: number, b: number) => clamp((t - a) / (b - a));

export type PhaseInfo = {
  phase: Phase;
  p: number; // progreso 0..1 dentro de la fase
  local: number; // segundos desde que empezó la fase
  len: number; // duración de la fase en segundos
};

export const getPhase = (t: number, cut: Cut): PhaseInfo => {
  const b = BOUNDS[cut];
  for (let i = 0; i < PHASES.length; i++) {
    if (t < b[i + 1] || i === PHASES.length - 1) {
      const len = b[i + 1] - b[i];
      return { phase: PHASES[i], p: clamp((t - b[i]) / len), local: t - b[i], len };
    }
  }
  return { phase: "wink", p: 1, local: 0, len: 1 };
};
