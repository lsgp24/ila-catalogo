import React from "react";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import { ThreeCanvas } from "@remotion/three";
import { loadFont } from "@remotion/google-fonts/ArchivoBlack";
import * as THREE from "three";
import { z } from "zod";
import { CHARACTERS, Scene3D } from "./Scene3D";
import { useStl } from "./models";
import { BOUNDS, Cut, Phase, getPhase, range } from "./timeline";

const { fontFamily } = loadFont();

export const naceSchema = z.object({
  cut: z.enum(["20", "10"]),
  showText: z.boolean(),
  episode: z.number(),
  optionA: z.string(),
  optionB: z.string(),
  character: z.enum(["fantasma", "alien"]),
  rawColor: z.string(),
  headColor: z.string(),
  tubeColor: z.string(),
  withAudio: z.boolean(),
});
export type NaceProps = z.infer<typeof naceSchema>;

class Catch extends React.Component<{ children: React.ReactNode }, { e: boolean }> {
  state = { e: false };
  static getDerivedStateFromError() {
    return { e: true };
  }
  componentDidCatch(err: unknown) {
    console.warn("SCENE ERROR", String(err), (err as Error)?.stack);
  }
  render() {
    return this.state.e ? null : this.props.children;
  }
}

// ---------- Fondos desenfocados (bokeh) ----------
const Bokeh: React.FC<{ color: string; count: number; seed: number; t: number; blur: number }> = ({
  color,
  count,
  seed,
  t,
  blur,
}) => {
  const items = Array.from({ length: count }, (_, i) => {
    const r = (k: number) => {
      const x = Math.sin((i + 1) * 12.9898 * (k + 1) + seed * 78.233) * 43758.5453;
      return x - Math.floor(x);
    };
    return { x: r(1) * 100, y: r(2) * 100, s: 60 + r(3) * 220, o: 0.08 + r(4) * 0.25, d: r(5) };
  });
  return (
    <AbsoluteFill style={{ filter: `blur(${blur}px)` }}>
      {items.map((b, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: `${b.x + Math.sin(t * 0.3 + b.d * 6) * 1.5}%`,
            top: `${b.y}%`,
            width: b.s,
            height: b.s,
            borderRadius: "50%",
            background: color,
            opacity: b.o,
            transform: "translate(-50%,-50%)",
          }}
        />
      ))}
    </AbsoluteFill>
  );
};

const Background: React.FC<{ phase: Phase; t: number }> = ({ phase, t }) => {
  if (phase === "sketch") {
    return (
      <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 45%, #1a2130 0%, #080a10 70%)" }}>
        <AbsoluteFill
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,200,140,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,200,140,0.05) 1px, transparent 1px)",
            backgroundSize: "60px 60px",
            maskImage: "radial-gradient(circle at 50% 45%, black 20%, transparent 70%)",
          }}
        />
      </AbsoluteFill>
    );
  }
  if (phase === "drop" || phase === "print") {
    return (
      <AbsoluteFill style={{ background: "radial-gradient(circle at 60% 35%, #3a2616 0%, #0b0806 65%)" }}>
        <Bokeh color="#ffb46b" count={14} seed={2} t={t} blur={18} />
        <Bokeh color="#7fa8ff" count={5} seed={9} t={t} blur={24} />
      </AbsoluteFill>
    );
  }
  // mesa junto a la ventana, luz cálida
  return (
    <AbsoluteFill style={{ background: "linear-gradient(180deg, #e9d6b8 0%, #c9a680 45%, #7a5a3e 100%)" }}>
      <AbsoluteFill style={{ filter: "blur(38px)" }}>
        <div style={{ position: "absolute", left: "-8%", top: "4%", width: "46%", height: "38%", background: "#fff6e4", opacity: 0.9 }} />
        <div style={{ position: "absolute", left: "-8%", top: "44%", width: "46%", height: "6%", background: "#fff6e4", opacity: 0.55 }} />
        <div style={{ position: "absolute", right: "6%", top: "10%", width: "22%", height: "30%", background: "#4f6b4a", opacity: 0.45, borderRadius: "50%" }} />
      </AbsoluteFill>
      <Bokeh color="#fff1d6" count={10} seed={5} t={t} blur={14} />
    </AbsoluteFill>
  );
};

// ---------- Textos ----------
const Line: React.FC<{ children: React.ReactNode; size?: number; color?: string }> = ({
  children,
  size = 92,
  color = "#ffffff",
}) => (
  <div
    style={{
      fontFamily,
      fontSize: size,
      lineHeight: 1.04,
      color,
      textAlign: "center",
      whiteSpace: "nowrap",
      textTransform: "uppercase",
      letterSpacing: -1,
      WebkitTextStroke: "3px rgba(0,0,0,0.55)",
      paintOrder: "stroke fill",
      textShadow: "0 6px 24px rgba(0,0,0,0.55)",
    }}
  >
    {children}
  </div>
);

const Caption: React.FC<{ t: number; from: number; to: number; lines: string[]; top?: string; size?: number }> = ({
  t,
  from,
  to,
  lines,
  top = "72%",
  size,
}) => {
  const inP = range(t, from, from + 0.25);
  const out = 1 - range(t, to - 0.2, to);
  const o = Math.min(inP, out);
  if (o <= 0) return null;
  const s = 0.86 + 0.14 * (1 - Math.pow(1 - inP, 3));
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        transform: `translateY(-50%) scale(${s})`,
        opacity: o,
      }}
    >
      <div style={{ padding: "18px 40px", borderRadius: 36, background: "rgba(10,8,6,0.45)" }}>
        {lines.map((l) => (
          <Line key={l} size={size}>
            {l}
          </Line>
        ))}
      </div>
    </div>
  );
};

const Overlay: React.FC<{ t: number; cut: Cut; props: NaceProps }> = ({ t, cut, props }) => {
  const b = BOUNDS[cut];
  const voteIn = range(t, b[4] + 0.35, b[4] + 0.6);
  return (
    <AbsoluteFill>
      {/* serie numerada */}
      <div style={{ position: "absolute", top: 150, left: 0, right: 0, opacity: 1 - range(t, b[4] - 0.3, b[4]) }}>
        <Line size={46} color="#ffd9a3">
          Nace un tubito
        </Line>
        <Line size={46} color="#ffd9a3">
          #{props.episode}
        </Line>
      </div>
      <Caption t={t} from={0} to={b[1] + 0.5} lines={["Esto va a", "ser un personaje"]} top="70%" />
      <Caption t={t} from={b[1] + 0.6} to={b[2]} lines={["Primero", "la idea"]} />
      <Caption t={t} from={b[2] + 0.2} to={b[3]} lines={["Capa", "por capa"]} />
      <Caption t={t} from={b[3] + 0.3} to={b[4]} lines={["Pintado", "a mano"]} />
      {/* cierre */}
      {t >= b[4] ? (
        <>
          <Caption t={t} from={b[4] + 0.05} to={b[5] + 1} lines={["¿Quién nace", "mañana?"]} top="17%" size={112} />
          <div
            style={{
              position: "absolute",
              top: "74%",
              left: 0,
              right: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 22,
              opacity: voteIn,
              transform: `translateY(${(1 - voteIn) * 40}px)`,
            }}
          >
            <Line size={64}>Votá en comentarios</Line>
            <div style={{ display: "flex", gap: 26 }}>
              {[
                ["A", props.optionA],
                ["B", props.optionB],
              ].map(([k, name]) => (
                <div
                  key={k}
                  style={{
                    background: k === "A" ? "#ff7a2a" : "#2f7d6d",
                    borderRadius: 30,
                    padding: "18px 30px",
                    minWidth: 380,
                    border: "4px solid rgba(255,255,255,0.85)",
                    boxShadow: "0 10px 30px rgba(0,0,0,0.35)",
                  }}
                >
                  <Line size={84}>{k}</Line>
                  <Line size={40}>{name}</Line>
                </div>
              ))}
            </div>
          </div>
        </>
      ) : null}
    </AbsoluteFill>
  );
};

// ---------- Destellos de transición ----------
const Flash: React.FC<{ t: number; cut: Cut }> = ({ t, cut }) => {
  const b = BOUNDS[cut];
  let o = 0;
  [b[1], b[2], b[3]].forEach((x, i) => {
    const d = t - x;
    const w = i === 2 ? 0.35 : 0.22; // golpe más fuerte en el seg. 12
    if (d > -0.06 && d < w) o = Math.max(o, d < 0 ? (d + 0.06) / 0.06 : 1 - d / w);
  });
  if (o <= 0) return null;
  return <AbsoluteFill style={{ background: "#fff4e2", opacity: o * 0.85 }} />;
};

export const NaceUnTubito: React.FC<NaceProps & { atTime?: number }> = (props) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = props.atTime ?? frame / fps;
  const ph = getPhase(t, props.cut);
  // los STL se cargan acá (fuera del canvas) para que el render espere a que estén listos
  const head = useStl(CHARACTERS[props.character].stl);
  const tube = useStl("tubo");
  const vignette = interpolate(t, [0, 0.4], [0.75, 0.45], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ backgroundColor: "#0b0806" }}>
      <Background phase={ph.phase} t={t} />
      <ThreeCanvas
        width={width}
        height={height}
        shadows
        dpr={1}
        gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
        onCreated={({ gl }) => {
          gl.localClippingEnabled = true;
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.05;
          gl.shadowMap.type = THREE.PCFSoftShadowMap;
        }}
        camera={{ fov: 30, near: 0.01, far: 100, position: [0, 1, 4] }}
      >
        <Catch>
        <Scene3D
          ph={ph}
          character={props.character}
          head={head}
          tube={tube}
          still={props.atTime !== undefined}
          palette={{ raw: props.rawColor, head: props.headColor, tube: props.tubeColor }}
        />
        </Catch>
      </ThreeCanvas>
      <AbsoluteFill
        style={{ background: `radial-gradient(ellipse at 50% 48%, transparent 45%, rgba(0,0,0,${vignette}) 100%)` }}
      />
      {/* grano fílmico suave */}
      <AbsoluteFill style={{ opacity: 0.05, mixBlendMode: "overlay", background: `repeating-radial-gradient(circle at ${(frame * 37) % 100}% ${(frame * 53) % 100}%, #fff 0 1px, #000 1px 3px)` }} />
      <Flash t={t} cut={props.cut} />
      {props.showText ? <Overlay t={t} cut={props.cut} props={props} /> : null}
      {props.withAudio && props.atTime === undefined ? <Audio src={staticFile(`mambo/audio${props.cut}.wav`)} /> : null}
    </AbsoluteFill>
  );
};

// ---------- Miniaturas ----------
export const thumbSchema = naceSchema.extend({ variant: z.number() });
export const Miniatura: React.FC<z.infer<typeof thumbSchema>> = (props) => {
  const times: Record<number, number> = { 1: 16.2, 2: 9.2, 3: 18.15 };
  const titleTop: Record<number, string> = { 1: "58%", 2: "16%", 3: "16%" };
  const titles: Record<number, string[]> = {
    1: ["Nace un", "tubito"],
    2: ["Capa", "por capa"],
    3: ["¿Quién nace", "mañana?"],
  };
  return (
    <AbsoluteFill>
      <NaceUnTubito {...props} cut="20" showText={false} withAudio={false} atTime={times[props.variant]} />
      <div style={{ position: "absolute", top: titleTop[props.variant], left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ padding: "22px 44px", borderRadius: 40, background: "rgba(10,8,6,0.4)" }}>
          {titles[props.variant].map((l) => (
            <Line key={l} size={130}>
              {l}
            </Line>
          ))}
        </div>
      </div>
      <div style={{ position: "absolute", bottom: "12%", left: 0, right: 0 }}>
        <Line size={72} color="#ffd9a3">
          #{props.episode}
        </Line>
      </div>
    </AbsoluteFill>
  );
};
