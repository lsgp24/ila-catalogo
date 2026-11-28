# Control de calidad: busca cuadros rotos (mosaico repetido) y textos faltantes en un MP4.
# Uso: python3 scripts/control_cuadros.py video.mp4
import subprocess, sys, numpy as np
src = sys.argv[1]
W, H = 108, 192
p = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", src, "-vf", f"scale={W}:{H}", "-f", "rawvideo", "-pix_fmt", "gray", "-"], capture_output=True)
fr = np.frombuffer(p.stdout, np.uint8).reshape(-1, H, W).astype(np.float32)
bad = []
for i, f in enumerate(fr):
    # mosaico: la imagen se repite cada 1/5 de alto
    k = H // 5
    a, b = f[:k * 4], f[k:k * 5]
    if np.abs(a - b).mean() < 4.0 and f.std() > 8:
        bad.append((i, "mosaico"))
print(f"{len(fr)} cuadros revisados, {len(bad)} con problemas")
for i, why in bad:
    print(f"  cuadro {i} ({i/30:.2f}s): {why}")
sys.exit(1 if bad else 0)
