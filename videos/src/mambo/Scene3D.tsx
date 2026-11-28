import React, { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { random } from "remotion";
import { Tubito, TubitoMaterials } from "./Tubito";
import { EYE_X, EYE_Y, EYE_Z, EYE_R, HEIGHT, circle, meridian, parallel, radiusAt, strokeGeometry } from "./geometry";
import { makeLayerBump, makePEI, makeRadialAlpha, makeSoft, makeWood } from "./textures";
import { PhaseInfo, clamp, ease, easeOut, range } from "./timeline";

export type Palette = { body: string; base: string };

const useMaterials = (palette: Palette) =>
  useMemo(() => {
    const bump = makeLayerBump();
    const pla = (color: string, extra: Partial<THREE.MeshPhysicalMaterialParameters> = {}) =>
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.42,
        metalness: 0,
        clearcoat: 0.25,
        clearcoatRoughness: 0.35,
        sheen: 0.3,
        sheenRoughness: 0.6,
        bumpMap: bump,
        bumpScale: 1.4,
        ...extra,
      });
    const paint = (color: string, extra: Partial<THREE.MeshPhysicalMaterialParameters> = {}) =>
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.38,
        clearcoat: 0.55,
        clearcoatRoughness: 0.25,
        bumpMap: bump,
        bumpScale: 0.45,
        ...extra,
      });
    const rawBody = pla("#ece5d8");
    const raw: TubitoMaterials = {
      body: rawBody,
      base: rawBody,
      eye: rawBody,
      pupil: rawBody,
      mouth: rawBody,
      shine: rawBody,
    };
    const painted: TubitoMaterials = {
      body: paint(palette.body),
      base: paint(palette.base, { roughness: 0.5 }),
      eye: paint("#f7f3ea", { roughness: 0.2, clearcoat: 1, bumpScale: 0.15 }),
      pupil: paint("#121212", { roughness: 0.15, clearcoat: 1, bumpScale: 0 }),
      mouth: paint("#2a1712", { bumpScale: 0 }),
      shine: new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false }),
    };
    const holoMat = new THREE.MeshPhysicalMaterial({
      color: "#ffcf8a",
      emissive: "#ff9a3c",
      emissiveIntensity: 0.35,
      roughness: 0.25,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    const holo: TubitoMaterials = {
      body: holoMat,
      base: holoMat,
      eye: holoMat,
      pupil: holoMat,
      mouth: holoMat,
      shine: holoMat,
    };
    const all = (m: TubitoMaterials) => Array.from(new Set(Object.values(m)));
    return { raw, painted, holo, all };
  }, [palette.body, palette.base]);

const setClip = (mats: THREE.Material[], planes: THREE.Plane[]) => {
  mats.forEach((m) => {
    m.clippingPlanes = planes;
    m.clipShadows = true;
  });
};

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

const CameraRig: React.FC<{ pos: THREE.Vector3; target: THREE.Vector3; fov: number }> = ({
  pos,
  target,
  fov,
}) => {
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
const Nozzle: React.FC<{ position: [number, number, number] }> = ({ position }) => {
  const brass = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: "#c9a24a", metalness: 1, roughness: 0.28 }),
    [],
  );
  const alu = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: "#b9bcc0", metalness: 1, roughness: 0.4 }),
    [],
  );
  return (
    <group position={position}>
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
const Stroke: React.FC<{ geo: THREE.TubeGeometry; halo: THREE.TubeGeometry; prog: number; opacity: number }> = ({
  geo,
  halo,
  prog,
  opacity,
}) => {
  const core = useMemo(
    () => new THREE.MeshBasicMaterial({ color: "#fff4dc", toneMapped: false, transparent: true }),
    [],
  );
  const glow = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#ff9d3d",
        toneMapped: false,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [],
  );
  core.opacity = opacity;
  glow.opacity = 0.35 * opacity;
  const n = geo.index!.count;
  const draw = Math.floor((prog * n) / 6) * 6;
  geo.setDrawRange(0, draw);
  halo.setDrawRange(0, Math.floor((prog * halo.index!.count) / 6) * 6);
  if (prog <= 0 || opacity <= 0) return null;
  return (
    <group>
      <mesh geometry={geo} material={core} />
      <mesh geometry={halo} material={glow} />
    </group>
  );
};

const N_MERIDIANS = 16;
const PARALLEL_Y = [0.06, 0.2, 0.4, 0.6, 0.8, 1.0, 1.2, 1.38, 1.52, 1.64];

const Sketch: React.FC<{ ph: PhaseInfo; holo: TubitoMaterials; allHolo: THREE.Material[] }> = ({
  ph,
  holo,
  allHolo,
}) => {
  const strokes = useMemo(() => {
    const mk = (pts: THREE.Vector3[], closed = false) => ({
      geo: strokeGeometry(pts, 0.006, closed),
      halo: strokeGeometry(pts, 0.022, closed),
    });
    return {
      outline: [mk(meridian(Math.PI / 2)), mk(meridian(-Math.PI / 2))],
      eyes: [-1, 1].map((s) => mk(circle(s * EYE_X, EYE_Y, EYE_Z + EYE_R + 0.01, EYE_R), true)),
      meridians: Array.from({ length: N_MERIDIANS }, (_, i) => mk(meridian((i / N_MERIDIANS) * Math.PI * 2))),
      parallels: PARALLEL_Y.map((y) => mk(parallel(y), true)),
    };
  }, []);
  const p = ph.p;
  const draw = ease(range(p, 0.0, 0.28));
  const sweep = ease(range(p, 0.25, 0.55));
  const ringsP = ease(range(p, 0.38, 0.62));
  const fill = ease(range(p, 0.58, 0.9));
  const lineFade = 1 - range(p, 0.82, 1) * 0.85;
  holo.body.opacity = fill * 0.85;
  (holo.body as THREE.MeshPhysicalMaterial).emissiveIntensity = 0.35 + (1 - fill) * 0.6;
  const fillPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), []);
  fillPlane.constant = fill * (HEIGHT + 0.05);
  setClip(allHolo, [fillPlane]);
  return (
    <group>
      {strokes.outline.map((s, i) => (
        <Stroke key={`o${i}`} geo={s.geo} halo={s.halo} prog={draw} opacity={lineFade} />
      ))}
      {strokes.eyes.map((s, i) => (
        <Stroke key={`e${i}`} geo={s.geo} halo={s.halo} prog={draw} opacity={lineFade * (1 - sweep)} />
      ))}
      {strokes.meridians.map((s, i) => {
        const at = i / N_MERIDIANS;
        const vis = clamp((sweep - at) * 6);
        return <Stroke key={`m${i}`} geo={s.geo} halo={s.halo} prog={vis} opacity={lineFade * 0.8} />;
      })}
      {strokes.parallels.map((s, i) => {
        const vis = clamp((ringsP - i / PARALLEL_Y.length) * 5);
        return <Stroke key={`p${i}`} geo={s.geo} halo={s.halo} prog={vis} opacity={lineFade * 0.7} />;
      })}
      {fill > 0 ? <Tubito mats={holo} showPupils={false} /> : null}
      {/* filo luminoso del relleno */}
      {fill > 0 && fill < 1 ? (
        <mesh position={[0, fillPlane.constant, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[radiusAt(fillPlane.constant) + 0.01, 0.012, 8, 96]} />
          <meshBasicMaterial color="#ffe0a8" toneMapped={false} />
        </mesh>
      ) : null}
    </group>
  );
};

// ---------- Fase 3: impresión capa por capa ----------
const Print: React.FC<{ ph: PhaseInfo; raw: TubitoMaterials; allRaw: THREE.Material[] }> = ({
  ph,
  raw,
  allRaw,
}) => {
  const pei = useMemo(() => makePEI(), []);
  const soft = useMemo(() => makeSoft(), []);
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), []);
  const h = 0.02 + ph.p * (HEIGHT + 0.03);
  plane.constant = h;
  setClip(allRaw, [plane]);
  const r = radiusAt(Math.min(h, HEIGHT - 0.01));
  const ang = ph.local * 9;
  const tip: [number, number, number] = [Math.sin(ang) * r, h + 0.006, Math.cos(ang) * r];
  const steamMat = useMemo(
    () =>
      Array.from(
        { length: 10 },
        () => new THREE.SpriteMaterial({ map: soft, color: "#fff3e6", transparent: true, depthWrite: false }),
      ),
    [soft],
  );
  const fresh = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#f4ede2",
        emissive: "#ff7a2a",
        emissiveIntensity: 0.35,
        roughness: 0.15,
        clearcoat: 1,
      }),
    [],
  );
  const infillMat = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const g = c.getContext("2d")!;
    g.fillStyle = "#d9d1c3";
    g.fillRect(0, 0, 512, 512);
    g.strokeStyle = "#f3ece0";
    g.lineWidth = 5;
    for (let i = -512; i < 1024; i += 34) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 512, 512); g.stroke();
      g.beginPath(); g.moveTo(i + 512, 0); g.lineTo(i, 512); g.stroke();
    }
    for (let k = 0; k < 3; k++) {
      g.beginPath(); g.arc(256, 256, 250 - k * 7, 0, Math.PI * 2); g.lineWidth = 6; g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.4, clearcoat: 0.3 });
  }, []);
  const threadMat = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: "#f2ebdf", roughness: 0.2, transmission: 0.3, thickness: 0.01 }),
    [],
  );
  const threads = useMemo(
    () =>
      Array.from({ length: 4 }, (_, i) => {
        const a0 = random(`ta${i}`) * Math.PI * 2;
        const a1 = a0 + 0.6 + random(`tb${i}`) * 1.2;
        return { a0, a1, dy: 0.05 + random(`tc${i}`) * 0.15 };
      }),
    [],
  );
  return (
    <group>
      <mesh position={[0, -0.02, 0]} receiveShadow>
        <boxGeometry args={[5, 0.04, 5]} />
        <meshPhysicalMaterial map={pei} roughness={0.55} metalness={0.2} clearcoat={0.3} />
      </mesh>
      <Tubito mats={raw} showPupils={false} />
      {h < HEIGHT - 0.02 ? (
        <mesh position={[0, h - 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} material={infillMat}>
          <circleGeometry args={[Math.max(0.01, r - 0.004), 96]} />
        </mesh>
      ) : null}
      {/* capa recién depositada, brillante y caliente */}
      {h < HEIGHT ? (
        <mesh position={[0, h - 0.006, 0]} rotation={[Math.PI / 2, 0, 0]} material={fresh}>
          <torusGeometry args={[r, 0.009, 8, 128]} />
        </mesh>
      ) : null}
      <Nozzle position={tip} />
      {/* hilitos finos de PLA */}
      {threads.map((t, i) => {
        const y = Math.max(0.05, h - t.dy);
        const rr = radiusAt(y) + 0.004;
        const p0 = new THREE.Vector3(Math.sin(t.a0) * rr, y, Math.cos(t.a0) * rr);
        const p2 = new THREE.Vector3(Math.sin(t.a1) * rr, y - 0.02, Math.cos(t.a1) * rr);
        const mid = p0.clone().add(p2).multiplyScalar(0.5);
        mid.setLength(rr * 1.18);
        mid.y = y - 0.08;
        const geo = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p0, mid, p2), 24, 0.0016, 5);
        return h > 0.2 ? <mesh key={i} geometry={geo} material={threadMat} /> : null;
      })}
      {/* vapor de calor */}
      {steamMat.map((m, i) => {
        const period = 1.6 + random(`sp${i}`) * 0.8;
        const k = ((ph.local + random(`so${i}`) * period) % period) / period;
        const a = ang - 0.6 - random(`sa${i}`) * 1.2;
        m.opacity = Math.sin(k * Math.PI) * 0.22;
        const sc = 0.12 + k * 0.35;
        return (
          <sprite
            key={i}
            material={m}
            position={[Math.sin(a) * (r + 0.05), h + 0.05 + k * 0.6, Math.cos(a) * (r + 0.05)]}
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
      <meshPhysicalMaterial
        map={wood}
        alphaMap={alpha}
        transparent
        roughness={0.55}
        clearcoat={0.15}
        clearcoatRoughness={0.5}
      />
    </mesh>
  );
};

export const Scene3D: React.FC<{
  ph: PhaseInfo;
  palette: Palette;
}> = ({ ph, palette }) => {
  const M = useMaterials(palette);
  const allRaw = useMemo(() => M.all(M.raw), [M]);
  const allPainted = useMemo(() => M.all(M.painted), [M]);
  const allHolo = useMemo(() => M.all(M.holo), [M]);
  const wipeLow = useMemo(() => new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), []);
  const wipeHigh = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []);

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
    const front = range(ph.p, 0.22, 1);
    const a = ease(front) * Math.PI * 1.35;
    const rad = 7.4 - ease(ph.p) * 1.2;
    cam = {
      pos: new THREE.Vector3(Math.sin(a) * rad, 0.95 + ease(front) * 1.1, Math.cos(a) * rad),
      target: new THREE.Vector3(0, 0.8, 0),
      fov: 30,
    };
    env = 0.4;
    content = <Sketch ph={ph} holo={M.holo} allHolo={allHolo} />;
    lights = (
      <>
        <ambientLight intensity={0.3} />
        <pointLight position={[2, 3, 2]} intensity={12} color="#ffd8a8" />
      </>
    );
  } else if (ph.phase === "print") {
    const h = 0.02 + ph.p * (HEIGHT + 0.03);
    const a = 0.5 + ph.local * 0.12;
    const rad = 5.0 - Math.sin(ph.p * Math.PI) * 0.6;
    cam = {
      pos: new THREE.Vector3(Math.sin(a) * rad, h + 0.9, Math.cos(a) * rad),
      target: new THREE.Vector3(0, Math.max(0.2, h - 0.02), 0),
      fov: 22,
    };
    env = 0.55;
    content = <Print ph={ph} raw={M.raw} allRaw={allRaw} />;
    lights = (
      <>
        <spotLight
          position={[2.5, 4, 2]}
          angle={0.5}
          penumbra={0.8}
          intensity={60}
          color="#ffc58a"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0004}
        />
        <pointLight position={[-2, 1.5, -1.5]} intensity={8} color="#86aaff" />
        <pointLight position={[0, 2.5, -2.5]} intensity={10} color="#ffffff" />
      </>
    );
  } else {
    // pintado + guiño: misma mesa, misma luz cálida de ventana
    const isWink = ph.phase === "wink";
    const wipe = isWink ? 2 : ease(range(ph.local, 0.1, Math.min(1.3, ph.len * 0.5))) * 1.95;
    wipeLow.constant = wipe;
    wipeHigh.constant = -wipe;
    setClip(allPainted, [wipeLow]);
    setClip(allRaw, [wipeHigh]);

    const winkT = isWink ? ph.local : 0;
    const lid = isWink
      ? winkT < 0.85
        ? 0
        : winkT < 1.05
          ? easeOut((winkT - 0.85) / 0.2)
          : winkT < 1.35
            ? 1
            : 1 - easeOut((winkT - 1.35) / 0.25)
      : 0;
    const look = isWink ? easeOut(range(winkT, 0.1, 0.5)) : 0;
    const tilt = isWink ? Math.sin(Math.PI * clamp((winkT - 0.75) / 0.9)) * 0.08 : 0;
    const turn = isWink ? 0 : -0.35 + ease(ph.p) * 0.25;

    if (isWink) {
      const k = ease(range(ph.local, 0, 0.9));
      cam = {
        pos: new THREE.Vector3(0.5 * (1 - k), 1.25 + k * 0.1, 6.2 - k * 1.7),
        target: new THREE.Vector3(0, 0.95 + k * 0.12, 0),
        fov: 28,
      };
    } else {
      const k = ease(ph.p);
      cam = {
        pos: new THREE.Vector3(2.2 - k * 1.6, 0.9 + k * 0.35, 7.2 - k * 1.0),
        target: new THREE.Vector3(0, 0.82 + k * 0.1, 0),
        fov: 28,
      };
    }
    env = 0.45;
    content = (
      <group>
        <Table />
        <group rotation={[0, turn, tilt]}>
          <Tubito mats={M.painted} lidR={lid} lookX={-look * 0.05} lookY={look * 0.08} showPupils />
          {wipe < 1.95 ? <Tubito mats={M.raw} showPupils={false} /> : null}
          {wipe > 0 && wipe < 1.9 ? (
            <mesh position={[0, wipe, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[radiusAt(wipe) + 0.004, 0.006, 8, 128]} />
              <meshPhysicalMaterial color={palette.body} clearcoat={1} roughness={0.05} />
            </mesh>
          ) : null}
        </group>
      </group>
    );
    lights = (
      <>
        <spotLight
          position={[-3.2, 3.4, 1.6]}
          angle={0.55}
          penumbra={0.9}
          intensity={70}
          color="#ffcf98"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0004}
          shadow-radius={6}
        />
        <hemisphereLight args={["#bcd3ff", "#6b4a2e", 0.5]} />
        <pointLight position={[2.2, 1.6, -1.8]} intensity={9} color="#9ec2ff" />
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

export { EYE_X, EYE_Y, EYE_Z };
