// Carga de los STL reales de Mambo Lab (en public/mambo/models, fuera de git).
import { useEffect, useState } from "react";
import { continueRender, delayRender, staticFile } from "remotion";
import * as THREE from "three";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// 1 unidad de escena = 70 mm  (el tubito completo mide ~1,8 unidades)
export const MM = 1 / 70;

const cache = new Map<string, Promise<THREE.BufferGeometry>>();

const load = (name: string) => {
  if (!cache.has(name)) {
    cache.set(
      name,
      fetch(staticFile(`mambo/models/${name}.stl`))
        .then((r) => r.arrayBuffer())
        .then((buf) => {
          let g = new STLLoader().parse(buf);
          g.deleteAttribute("normal");
          g = mergeVertices(g, 1e-4);
          // STL con Z hacia arriba -> escena con Y hacia arriba
          g.rotateX(-Math.PI / 2);
          g.scale(MM, MM, MM);
          g.computeVertexNormals();
          g.computeBoundingBox();
          return g;
        }),
    );
  }
  return cache.get(name)!;
};

export const useStl = (name: string) => {
  const [geo, setGeo] = useState<THREE.BufferGeometry | null>(null);
  const [handle] = useState(() => delayRender(`STL ${name}`, { timeoutInMilliseconds: 120000 }));
  useEffect(() => {
    load(name).then((g) => {
      setGeo(g);
      // dejar que el canvas 3D dibuje con el modelo antes de capturar
      setTimeout(() => continueRender(handle), 3000);
    });
  }, [name, handle]);
  return geo;
};

// Radio máximo de la pieza a cada altura (para guiar la boquilla).
export const radiusProfile = (g: THREE.BufferGeometry, bins = 80) => {
  const pos = g.attributes.position as THREE.BufferAttribute;
  const bb = g.boundingBox!;
  const r = new Float32Array(bins).fill(0);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const k = Math.min(bins - 1, Math.floor(((y - bb.min.y) / (bb.max.y - bb.min.y)) * bins));
    const rr = Math.hypot(pos.getX(i), pos.getZ(i));
    if (rr > r[k]) r[k] = rr;
  }
  return (y: number) => {
    const k = Math.min(bins - 1, Math.max(0, Math.floor(((y - bb.min.y) / (bb.max.y - bb.min.y)) * bins)));
    return r[k];
  };
};
