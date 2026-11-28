// Vista de control de los STL (frente / costado / atrás / abajo).
import React from "react";
import { AbsoluteFill } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useStl } from "./models";

const View: React.FC<{ name: string; rotY: number; rotX?: number }> = ({ name, rotY, rotX = 0 }) => {
  const g = useStl(name);
  return (
    <ThreeCanvas width={540} height={540} camera={{ position: [0, 0, 1.6], fov: 30 }}>
      <ambientLight intensity={0.6} />
      <directionalLight position={[1, 2, 3]} intensity={2.5} />
      {g ? (
        <group rotation={[rotX, rotY, 0]}>
          <mesh geometry={g} position={[0, -((g.boundingBox!.max.y + g.boundingBox!.min.y) / 2), 0]}>
            <meshStandardMaterial color="#ddd" roughness={0.5} />
          </mesh>
        </group>
      ) : null}
    </ThreeCanvas>
  );
};

export const StlPreview: React.FC<{ name: string }> = ({ name }) => (
  <AbsoluteFill style={{ background: "#333", display: "flex", flexWrap: "wrap", flexDirection: "row" }}>
    <View name={name} rotY={0} />
    <View name={name} rotY={Math.PI / 2} />
    <View name={name} rotY={Math.PI} />
    <View name={name} rotY={-Math.PI / 2} />
  </AbsoluteFill>
);
