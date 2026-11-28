import React, { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { random } from "remotion";
import { MM, radiusProfile } from "./models";
import { makePEI, makeRadialAlpha, makeSoft, makeWood } from "./textures";
import { PhaseInfo, clamp, ease, easeOut, range } from "./timeline";

// ---------- Personajes (STL reales) ----------
export type CharacterId = "fantasma" | "alien";
type CharacterDef = {
  stl: string;
  faceRot: number; // giro para que la cara mire a cámara
  zMinMm: number; // base de la cabeza en el STL
  zMaxMm: number;
  ceilingMm: number; // techo del hueco que apoya en la boca del tubo
  eyeMm: [number, number, number]; // ojo del guiño (x, altura, adelante)
};
export const CHARACTERS: Record<CharacterId, CharacterDef> = {
  fantasma: { stl: "fantasma", faceRot: Math.PI, zMinMm: -5.5, zMaxMm: 19.15, ceilingMm: 11.5, eyeMm: [4.2, 5.4, 12.2] },
  alien: { stl: "alien", faceRot: 0, zMinMm: 0, zMaxMm: 30.51, ceilingMm: 25.1, eyeMm: [6.8, 16.2, 12.6] },
};
// Encastre: el techo del hueco de la cabeza apoya en la boca del tubo (110 mm).
const headOffset = (ch: CharacterDef) => (110 - ch.ceilingMm) * MM;

export type Palette = { raw: string; head: string; tube: string };

// PLA con líneas de capa de 0,2 mm reales (en coordenadas de mundo, sin UVs).
const pla = (color: string, layer: number, extra: Partial<THREE.MeshPhysicalMaterialParameters> = {}) => {
  const m = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.45,
    clearcoat: 0.2,
    clearcoatRoughness: 0.4,
    sheen: 0.25,
    sheenRoughness: 0.6,
    ...extra,
  });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uLayer = { value: layer };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vWY;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWY = (modelMatrix * vec4(transformed, 1.0)).y;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vWY;\nuniform float uLayer;")
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        float lw = ${(0.2 * MM).toFixed(6)};
        float lp = vWY / lw * 6.2831853;
        float laa = clamp(1.0 - fwidth(vWY) / lw * 1.2, 0.0, 1.0);
        float ls = sin(lp) + 0.35 * sin(lp * 0.37 + 1.3);
        normal = normalize(normal + (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz * ls * 0.22 * uLayer * laa);
        diffuseColor.rgb *= 1.0 - 0.06 * uLayer * laa * (0.5 + 0.5 * sin(lp));`,
      );
  };
  m.customProgramCacheKey = () => `pla-${layer}`;
  return m;
};

const useMaterials = (palette: Palette) =>
  useMemo(() => {
    const raw = pla(palette.raw, 1);
    const rawCap = new THREE.MeshStandardMaterial({ color: palette.raw, roughness: 0.6, side: THREE.BackSide });
    const head = pla(palette.head, 0.45, { roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2 });
    const tube = pla(palette.tube, 0.7, { roughness: 0.72, clearcoat: 0.05, sheen: 0.1 });
    const holo = new THREE.MeshPhysicalMaterial({
      color: "#ffcf8a",
      emissive: "#ff9a3c",
      emissiveIntensity: 0.4,
      roughness: 0.25,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    });
    return { raw, rawCap, head, tube, holo };
  }, [palette.raw, palette.head, palette.tube]);

const setClip = (mats: THREE.Material[], planes: THREE.Plane[]) =>
  mats.forEach((m) => {
    m.clippingPlanes = planes;
    m.clipShadows = true;
  });

// Entorno de reflejos (estudio) sin descargas.
const Env: React.FC<{ intensity: number }> = ({ intensity }) => {
  const { gl, scene } = useThree();
  const env = useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const tex = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    return tex;
  }, [gl]);
  scene.environment = env;
  scene.environmentIntensity = intensity;
  return null;
};

const CameraRig: React.FC<{ pos: THREE.Vector3; target: THREE.Vector3; fov: number }> = ({ pos, target, fov }) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  camera.position.copy(pos);
  camera.lookAt(target);
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  return null;
};

// ---------- Boquilla de la impresora ----------
const Nozzle: React.FC<{ position: [number, number, number]; scale?: number }> = ({ position, scale = 1 }) => {
  const brass = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#c9a24a", metalness: 1, roughness: 0.28 }), []);
  const alu = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#b9bcc0", metalness: 1, roughness: 0.4 }), []);
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.07, 0]} material={brass} castShadow>
        <cylinderGeometry args={[0.085, 0.012, 0.14, 32]} />
      </mesh>
      <mesh position={[0, 0.17, 0]} material={brass} castShadow>
        <cylinderGeometry args={[0.11, 0.11, 0.07, 6]} />
      </mesh>
      <mesh position={[0.08, 0.36, 0]} material={alu} castShadow>
        <boxGeometry args={[0.5, 0.3, 0.32]} />
      </mesh>
      <mesh position={[0, 0.7, 0]} material={alu}>
        <cylinderGeometry args={[0.05, 0.05, 0.4, 24]} />
      </mesh>
    </group>
  );
};

// ---------- Fase 1: gota de filamento ----------
const Drop: React.FC<{ ph: PhaseInfo }> = ({ ph }) => {
  const mat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#ffb45e",
        emissive: "#ff6a1a",
        emissiveIntensity: 0.55,
        roughness: 0.05,
        clearcoat: 1,
        transmission: 0.35,
        thickness: 0.2,
        ior: 1.45,
      }),
    [],
  );
  const grow = easeOut(range(ph.p, 0, 0.45));
  const fall = range(ph.p, 0.4, 1);
  const y = 2.2 - 0.02 - fall * fall * 0.55;
  const stretch = 1 + fall * 0.9 + (1 - grow) * 0.2;
  const s = 0.025 + grow * 0.02;
  const threadLen = Math.max(0.001, 2.2 - y - s);
  return (
    <group>
      <Nozzle position={[0, 2.2, 0]} />
      <mesh position={[0, y, 0]} scale={[s / stretch ** 0.4, s * stretch, s / stretch ** 0.4]} material={mat}>
        <sphereGeometry args={[1, 48, 32]} />
      </mesh>
      {fall > 0 ? (
        <mesh position={[0, 2.2 - threadLen / 2, 0]} material={mat}>
          <cylinderGeometry args={[0.004 * (1 - fall * 0.6), 0.004, threadLen, 12]} />
        </mesh>
      ) : null}
    </group>
  );
};

// ---------- Fase 2: boceto luminoso -> malla -> volumen ----------
const holoShader = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uReveal: { value: 0 },
      uRim: { value: 1 },
      uGrid: { value: 0 },
      uFade: { value: 1 },
    },
    vertexShader: `
      varying vec3 vW; varying vec3 vN; varying vec3 vV;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - w.xyz);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform float uReveal; uniform float uRim; uniform float uGrid; uniform float uFade;
      varying vec3 vW; varying vec3 vN; varying vec3 vV;
      float gridLine(float v, float w) {
        float d = abs(fract(v) - 0.5);
        float fw = fwidth(v);
        return 1.0 - smoothstep(0.5 - w - fw, 0.5 - w, d);
      }
      void main() {
        if (vW.y > uReveal) discard;
        float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.0);
        float ang = atan(vW.x, vW.z) / 6.2831853 * 28.0;
        float g = max(gridLine(vW.y * 42.0, 0.03), gridLine(ang, 0.03));
        float scan = smoothstep(0.06, 0.0, uReveal - vW.y) * 1.5;
        float a = (rim * uRim * 1.4 + g * uGrid * 0.8 + scan) * uFade;
        if (!gl_FrontFacing) a *= 0.35;
        vec3 col = mix(vec3(1.0, 0.62, 0.25), vec3(1.0, 0.95, 0.85), clamp(rim + scan, 0.0, 1.0));
        gl_FragColor = vec4(col * a, a);
      }`,
  });

const Tubito: React.FC<{
  head: THREE.BufferGeometry;
  tube: THREE.BufferGeometry;
  ch: CharacterDef;
  headMat: THREE.Material | THREE.Material[];
  tubeMat: THREE.Material;
}> = ({ head, tube, ch, headMat, tubeMat }) => (
  <group>
    <mesh geometry={tube} material={tubeMat} castShadow receiveShadow />
    <group position={[0, headOffset(ch), 0]} rotation={[0, ch.faceRot, 0]}>
      {(Array.isArray(headMat) ? headMat : [headMat]).map((m, i) => (
        <mesh key={i} geometry={head} material={m} castShadow receiveShadow />
      ))}
    </group>
  </group>
);

const Sketch: React.FC<{
  ph: PhaseInfo;
  head: THREE.BufferGeometry;
  tube: THREE.BufferGeometry;
  ch: CharacterDef;
  holoFill: THREE.Material;
}> = ({ ph, head, tube, ch, holoFill }) => {
  const sh = useMemo(() => holoShader(), []);
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), []);
  const top = headOffset(ch) + ch.zMaxMm * MM;
  const p = ph.p;
  const reveal = ease(range(p, 0.0, 0.35));
  const grid = ease(range(p, 0.3, 0.55));
  const fill = ease(range(p, 0.55, 0.88));
  sh.uniforms.uReveal.value = -0.05 + reveal * (top + 0.1);
  sh.uniforms.uGrid.value = grid;
  sh.uniforms.uFade.value = 1 - range(p, 0.85, 1) * 0.8;
  plane.constant = fill * (top + 0.02);
  setClip([holoFill], [plane]);
  (holoFill as THREE.MeshPhysicalMaterial).opacity = 0.35 + fill * 0.45;
  return (
    <group>
      <Tubito head={head} tube={tube} ch={ch} headMat={sh} tubeMat={sh} />
      {fill > 0 ? <Tubito head={head} tube={tube} ch={ch} headMat={holoFill} tubeMat={holoFill} /> : null}
    </group>
  );
};

// ---------- Fase 3: la cabeza se imprime capa por capa ----------
const Print: React.FC<{
  ph: PhaseInfo;
  head: THREE.BufferGeometry;
  ch: CharacterDef;
  raw: THREE.Material;
  rawCap: THREE.Material;
}> = ({ ph, head, ch, raw, rawCap }) => {
  const pei = useMemo(() => makePEI(), []);
  const soft = useMemo(() => makeSoft(), []);
  const prof = useMemo(() => radiusProfile(head), [head]);
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), []);
  const steamMat = useMemo(
    () =>
      Array.from({ length: 10 }, () => new THREE.SpriteMaterial({ map: soft, color: "#fff3e6", transparent: true, depthWrite: false })),
    [soft],
  );
  const threadMat = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: "#d8d4cc", roughness: 0.2, transmission: 0.3, thickness: 0.01 }),
    [],
  );
  const threads = useMemo(
    () =>
      Array.from({ length: 4 }, (_, i) => {
        const a0 = random(`ta${i}`) * Math.PI * 2;
        const a1 = a0 + 0.6 + random(`tb${i}`) * 1.2;
        return { a0, a1, dy: 0.01 + random(`tc${i}`) * 0.03 };
      }),
    [],
  );
  const baseY = -ch.zMinMm * MM; // cabeza apoyada en la cama, hueco hacia abajo
  const H = (ch.zMaxMm - ch.zMinMm) * MM;
  const k = range(ph.p, 0, 0.95);
  const h = 0.002 + k * (H + 0.004);
  plane.constant = h;
  setClip([raw, rawCap], [plane]);
  // el radio se mide en coordenadas de la pieza (cuyo origen está a baseY de la cama)
  const r = prof(h - baseY) * 0.96;
  const ang = ph.local * 10;
  const done = ph.p > 0.95;
  const tip: [number, number, number] = done
    ? [0.12, H + 0.12 + range(ph.p, 0.95, 1) * 0.1, 0.05]
    : [Math.sin(ang) * r, h + 0.002, Math.cos(ang) * r];
  return (
    <group>
      <mesh position={[0, -0.01, 0]} receiveShadow>
        <boxGeometry args={[3, 0.02, 3]} />
        <meshPhysicalMaterial map={pei} roughness={0.55} metalness={0.2} clearcoat={0.3} />
      </mesh>
      <group position={[0, baseY, 0]} rotation={[0, ch.faceRot + 0.5, 0]}>
        <mesh geometry={head} material={raw} castShadow receiveShadow />
        <mesh geometry={head} material={rawCap} />
      </group>
      <Nozzle position={tip} scale={0.32} />
      {threads.map((t, i) => {
        const y = Math.max(0.01, h - t.dy);
        const rr = prof(y - baseY) * 0.98;
        const p0 = new THREE.Vector3(Math.sin(t.a0) * rr, y, Math.cos(t.a0) * rr);
        const p2 = new THREE.Vector3(Math.sin(t.a1) * rr, y - 0.004, Math.cos(t.a1) * rr);
        const mid = p0.clone().add(p2).multiplyScalar(0.5);
        mid.setLength(rr * 1.15);
        mid.y = y - 0.02;
        const geo = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p0, mid, p2), 20, 0.0006, 5);
        return h > 0.05 && !done ? <mesh key={i} geometry={geo} material={threadMat} /> : null;
      })}
      {steamMat.map((m, i) => {
        const period = 1.6 + random(`sp${i}`) * 0.8;
        const kk = ((ph.local + random(`so${i}`) * period) % period) / period;
        const a = ang - 0.6 - random(`sa${i}`) * 1.2;
        m.opacity = done ? 0 : Math.sin(kk * Math.PI) * 0.18;
        const sc = 0.03 + kk * 0.1;
        return (
          <sprite
            key={i}
            material={m}
            position={[Math.sin(a) * (r + 0.01), h + 0.01 + kk * 0.15, Math.cos(a) * (r + 0.01)]}
            scale={[sc, sc, sc]}
          />
        );
      })}
    </group>
  );
};

// ---------- Fases 4 y 5: mesa de madera, pintado y guiño ----------
const Table: React.FC = () => {
  const wood = useMemo(() => {
    const t = makeWood();
    t.repeat.set(2, 2);
    return t;
  }, []);
  const alpha = useMemo(() => makeRadialAlpha(0.12, 0.5), []);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[9, 9]} />
      <meshPhysicalMaterial map={wood} alphaMap={alpha} transparent roughness={0.55} clearcoat={0.15} clearcoatRoughness={0.5} />
    </mesh>
  );
};

// Destello del guiño
const Sparkle: React.FC<{ pos: THREE.Vector3; k: number }> = ({ pos, k }) => {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grd.addColorStop(0, "rgba(255,255,255,1)");
    grd.addColorStop(0.15, "rgba(255,245,220,0.6)");
    grd.addColorStop(1, "rgba(255,240,200,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = "rgba(255,255,255,0.95)";
    for (const [w, hh] of [
      [256, 6],
      [6, 256],
    ]) {
      g.beginPath();
      g.ellipse(128, 128, w / 2, hh / 2, 0, 0, Math.PI * 2);
      g.fill();
    }
    return new THREE.CanvasTexture(c);
  }, []);
  const mat = useMemo(
    () => new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, blending: THREE.AdditiveBlending }),
    [tex],
  );
  const s = Math.sin(Math.PI * clamp(k)) * 0.16;
  mat.rotation = k * 1.2;
  if (s <= 0) return null;
  return <sprite material={mat} position={pos} scale={[s, s, s]} />;
};

export const Scene3D: React.FC<{
  ph: PhaseInfo;
  palette: Palette;
  character: CharacterId;
  head: THREE.BufferGeometry | null;
  tube: THREE.BufferGeometry | null;
  still?: boolean; // miniaturas: personaje derecho, sin inclinación
}> = ({ ph, palette, character, head, tube, still }) => {
  const ch = CHARACTERS[character];
  const M = useMaterials(palette);
  const wipeLow = useMemo(() => new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), []);
  const wipeHigh = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []);
  if (!head || !tube) return null;

  const headTop = headOffset(ch) + ch.zMaxMm * MM;
  const headMid = headOffset(ch) + ((ch.zMaxMm + ch.zMinMm) / 2) * MM;
  const headBottom = headOffset(ch) + ch.zMinMm * MM;

  let cam = { pos: new THREE.Vector3(0, 1, 4), target: new THREE.Vector3(0, 1, 0), fov: 30 };
  let content: React.ReactNode = null;
  let env = 0.6;
  let lights: React.ReactNode = null;

  if (ph.phase === "drop") {
    const k = ease(ph.p);
    cam = {
      pos: new THREE.Vector3(0.4 - k * 0.15, 2.2 - k * 0.25, 2.3 - k * 0.2),
      target: new THREE.Vector3(0, 2.15 - k * 0.3, 0),
      fov: 22,
    };
    env = 0.5;
    content = <Drop ph={ph} />;
    lights = (
      <>
        <pointLight position={[0.8, 2.6, 0.8]} intensity={6} color="#ffcf9a" />
        <pointLight position={[-0.8, 1.8, -0.4]} intensity={4} color="#7fb2ff" />
      </>
    );
  } else if (ph.phase === "sketch") {
    const a = Math.PI * 0.15 + ease(ph.p) * Math.PI * 1.25;
    const rad = 5.6 - ease(ph.p) * 0.9;
    cam = {
      pos: new THREE.Vector3(Math.sin(a) * rad, 1.0 + ease(ph.p) * 0.6, Math.cos(a) * rad),
      target: new THREE.Vector3(0, 0.9 + ease(ph.p) * 0.15, 0),
      fov: 26,
    };
    env = 0.4;
    content = <Sketch ph={ph} head={head} tube={tube} ch={ch} holoFill={M.holo} />;
    lights = (
      <>
        <ambientLight intensity={0.3} />
        <pointLight position={[2, 3, 2]} intensity={12} color="#ffd8a8" />
      </>
    );
  } else if (ph.phase === "print") {
    const H = (ch.zMaxMm - ch.zMinMm) * MM;
    const h = range(ph.p, 0, 0.95) * H;
    const a = 0.2 + ph.local * 0.1;
    const rad = 2.1 - Math.sin(ph.p * Math.PI) * 0.3;
    cam = {
      pos: new THREE.Vector3(Math.sin(a) * rad, h + 0.45, Math.cos(a) * rad),
      target: new THREE.Vector3(0, Math.max(0.12, h * 0.6 + 0.08), 0),
      fov: 22,
    };
    env = 0.55;
    content = <Print ph={ph} head={head} ch={ch} raw={M.raw} rawCap={M.rawCap} />;
    lights = (
      <>
        <spotLight
          position={[1.2, 2, 1]}
          angle={0.5}
          penumbra={0.8}
          intensity={25}
          color="#ffc58a"
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0002}
        />
        <pointLight position={[-1, 0.8, -0.8]} intensity={3} color="#86aaff" />
        <pointLight position={[0, 1.2, -1.2]} intensity={4} color="#ffffff" />
      </>
    );
  } else {
    const isWink = ph.phase === "wink";
    const wipeK = isWink ? 1 : ease(range(ph.local, 0.15, Math.min(1.6, ph.len * 0.6)));
    const wipe = headBottom + wipeK * (headTop - headBottom + 0.01);
    wipeLow.constant = wipe;
    wipeHigh.constant = -wipe;
    setClip([M.head], [wipeLow]);
    setClip([M.raw], [wipeHigh]);

    const wt = isWink ? ph.local : 0;
    // movimiento canchero: se inclina, guiña con un destello y vuelve
    const tilt = isWink && !still ? Math.sin(Math.PI * clamp((wt - 0.55) / 1.1)) * 0.09 : 0;
    const hop = isWink && !still ? Math.max(0, Math.sin(Math.PI * clamp((wt - 0.5) / 0.35))) * 0.03 : 0;
    const turn = isWink ? -0.05 * (1 - easeOut(range(wt, 0, 0.5))) : -0.5 + ease(ph.p) * 0.45;
    const sparkleK = isWink ? range(wt, 0.85, 1.45) : 0;

    if (isWink) {
      const k = ease(range(wt, 0, 0.9));
      cam = {
        pos: new THREE.Vector3(0.25 * (1 - k), headMid + 0.02, 3.4 - k * 0.6),
        target: new THREE.Vector3(0, headMid + 0.04 - 0.1 * (1 - k), 0),
        fov: 24,
      };
    } else {
      // arranca en la cabeza (se ve el pintado) y abre a plano entero sobre la mesa
      const k = ease(range(ph.p, 0.25, 1));
      cam = {
        pos: new THREE.Vector3(0.5 + k * 0.6, headMid + 0.05 - k * 0.55, 2.3 + k * 2.7),
        target: new THREE.Vector3(0, headMid - k * 0.62, 0),
        fov: 24,
      };
    }
    env = 0.5;
    const eye = new THREE.Vector3(ch.eyeMm[0] * MM, headOffset(ch) + ch.eyeMm[1] * MM, (ch.eyeMm[2] + 1.5) * MM);
    content = (
      <group>
        <Table />
        <group rotation={[0, turn, 0]} position={[0, hop, 0]}>
          <group rotation={[0, 0, -tilt]}>
            <Tubito head={head} tube={tube} ch={ch} headMat={wipeK < 1 ? [M.head, M.raw] : [M.head]} tubeMat={M.tube} />
            <Sparkle pos={eye} k={sparkleK} />
          </group>
        </group>
      </group>
    );
    lights = (
      <>
        <spotLight
          position={[-3.2, 3.6, 2]}
          angle={0.5}
          penumbra={0.9}
          intensity={70}
          color="#ffcf98"
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0003}
          shadow-radius={6}
        />
        <hemisphereLight args={["#bcd3ff", "#6b4a2e", 0.55]} />
        <pointLight position={[2.2, 2.2, -1.8]} intensity={10} color="#9ec2ff" />
        <pointLight position={[0.6, headMid + 0.3, 1.4]} intensity={1.2} color="#fff2e0" />
      </>
    );
  }

  return (
    <>
      <Env intensity={env} />
      <CameraRig pos={cam.pos} target={cam.target} fov={cam.fov} />
      {lights}
      {content}
    </>
  );
};
