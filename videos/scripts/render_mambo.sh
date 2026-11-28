#!/bin/bash
# Exporta todos los entregables de "Nace un tubito #1".
# En una compu con Chrome normal se puede sacar BROWSER.
set -e
cd "$(dirname "$0")/.."
BROWSER=${BROWSER:---browser-executable=/opt/pw-browsers/chromium}
O=out/mambo
mkdir -p $O
for c in NaceUnTubito-20s NaceUnTubito-10s NaceUnTubito-20s-SinTexto NaceUnTubito-10s-SinTexto; do
  npx remotion render $c $O/$c.mp4 $BROWSER --concurrency=1 --crf=18
  python3 -I scripts/control_cuadros.py $O/$c.mp4
done
for v in 1 2 3; do
  npx remotion still Miniatura-$v $O/Miniatura-$v.jpg $BROWSER --jpeg-quality=92
done
