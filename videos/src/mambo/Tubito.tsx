import React, { useMemo } from "react";
import * as THREE from "three";
import { EYE_R, EYE_X, EYE_Y, EYE_Z, MOUTH_Y, PROFILE, radiusAt } from "./geometry";

export type TubitoMaterials = {
  body: THREE.Material;
  base: THREE.Material;
  eye: THREE.Material;
  pupil: THREE.Material;
  mouth: THREE.Material;
  shine: THREE.Material;
};

type Props = {
  mats: TubitoMaterials;
  lidL?: number; // 0 abierto, 1 cerrado
  lidR?: number;
  lookX?: number;
  lookY?: number;
  showPupils?: boolean;
};

const LID_OPEN = -0.55;
const LID_CLOSED = 1.45;

const Eye: React.FC<{
  x: number;
  lid: number;
  mats: TubitoMaterials;
  lookX: number;
  lookY: number;
  showPupils: boolean;
}> = ({ x, lid, mats, lookX, lookY, showPupils }) => {
  const dir = new THREE.Vector3(lookX - x * 0.35, lookY, 1).normalize();
  const pupilPos = dir.clone().multiplyScalar(EYE_R * 0.9);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  const rot = new THREE.Euler().setFromQuaternion(q);
  return (
    <group position={[x, EYE_Y, EYE_Z]}>
      <mesh castShadow material={mats.eye}>
        <sphereGeometry args={[EYE_R, 48, 32]} />
      </mesh>
      {showPupils ? (
        <>
          <mesh position={pupilPos} rotation={rot} scale={[1, 1, 0.3]} material={mats.pupil}>
            <sphereGeometry args={[0.062, 32, 16]} />
          </mesh>
          <mesh
            position={pupilPos.clone().add(new THREE.Vector3(0.022, 0.026, 0.012))}
            material={mats.shine}
          >
            <sphereGeometry args={[0.014, 16, 8]} />
          </mesh>
        </>
      ) : null}
      {lid > 0.75 ? (
        <mesh position={[0, -0.005, EYE_R + 0.004]} rotation={[0, 0, Math.PI * 1.12]} material={mats.mouth}>
          <torusGeometry args={[EYE_R * 0.75, 0.011, 8, 32, Math.PI * 0.76]} />
        </mesh>
      ) : null}
      <mesh
        castShadow
        rotation={[LID_OPEN + (LID_CLOSED - LID_OPEN) * lid, 0, x > 0 ? -0.12 : 0.12]}
        material={mats.body}
      >
        <sphereGeometry args={[EYE_R + 0.009, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
    </group>
  );
};

export const Tubito: React.FC<Props> = ({
  mats,
  lidL = 0,
  lidR = 0,
  lookX = 0,
  lookY = 0,
  showPupils = true,
}) => {
  const bodyGeo = useMemo(() => new THREE.LatheGeometry(PROFILE, 128), []);
  const baseGeo = useMemo(
    () =>
      new THREE.LatheGeometry(
        PROFILE.filter((p) => p.y <= 0.19).map((p) => new THREE.Vector2(p.x * 1.006, p.y)),
        128,
      ),
    [],
  );
  const mouthZ = radiusAt(MOUTH_Y) - 0.012;
  return (
    <group>
      <mesh castShadow receiveShadow geometry={bodyGeo} material={mats.body} />
      <mesh castShadow geometry={baseGeo} material={mats.base} />
      <Eye x={-EYE_X} lid={lidL} mats={mats} lookX={lookX} lookY={lookY} showPupils={showPupils} />
      <Eye x={EYE_X} lid={lidR} mats={mats} lookX={lookX} lookY={lookY} showPupils={showPupils} />
      {/* sonrisa de costado, canchera */}
      <mesh
        position={[0.04, MOUTH_Y, mouthZ]}
        rotation={[0, 0, Math.PI * 1.15 + 0.22]}
        material={mats.mouth}
      >
        <torusGeometry args={[0.075, 0.014, 10, 40, Math.PI * 0.7]} />
      </mesh>
      {/* bracitos */}
      {[-1, 1].map((s) => (
        <mesh
          key={s}
          castShadow
          position={[s * 0.5, 0.68, 0.06]}
          rotation={[0.15, 0, s * 0.42]}
          material={mats.body}
        >
          <capsuleGeometry args={[0.075, 0.2, 8, 24]} />
        </mesh>
      ))}
    </group>
  );
};
