# Audio de "Nace un tubito": ASMR de impresora + música instrumental.
# Golpe fuerte al empezar el pintado (seg. 12 en el corte de 20 s) y silencio al empezar el guiño (seg. 17).
# Uso: python3 scripts/mambo_audio.py  -> public/mambo/audio20.wav y audio10.wav
import wave
import numpy as np

SR = 48000
rng = np.random.default_rng(7)
BEAT = 0.6  # 100 BPM


def band_noise(n, lo, hi):
    spec = np.fft.rfft(rng.standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / SR)
    spec[(f < lo) | (f > hi)] = 0
    x = np.fft.irfft(spec, n)
    return x / (np.abs(x).max() + 1e-9)


def env_exp(n, decay):
    return np.exp(-np.arange(n) / SR / decay)


def add(buf, start, sig, gain=1.0):
    i = int(start * SR)
    if i >= len(buf):
        return
    j = min(len(buf), i + len(sig))
    buf[i:j] += sig[: j - i] * gain


def kick(g=1.0):
    n = int(0.45 * SR)
    t = np.arange(n) / SR
    f = 48 + 110 * np.exp(-t / 0.04)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(n, 0.16) * g


def hat():
    n = int(0.06 * SR)
    return band_noise(n, 7000, 16000) * env_exp(n, 0.015)


def clap():
    n = int(0.25 * SR)
    x = band_noise(n, 900, 5000) * env_exp(n, 0.07)
    return x


def pluck(freq, dur=0.5):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * freq * k * t) / k ** 1.6 for k in range(1, 6))
    return x * env_exp(n, 0.18) * 0.5


def bass(freq, dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * freq * t) + 0.3 * np.sin(2 * np.pi * freq * 2 * t)
    a = np.minimum(1, t / 0.01) * np.exp(-t / (dur * 0.9))
    return x * a * 0.6


def pad(freqs, dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * f * t + np.sin(2 * np.pi * 0.3 * t) * 0.5) for f in freqs)
    a = np.minimum(1, t / 0.4) * np.minimum(1, (dur - t) / 0.6)
    return x * a / len(freqs)


# Am - F - C - G (frecuencias raíz en octava baja y acordes)
CHORDS = [
    (110.0, [220.0, 261.6, 329.6]),
    (87.3, [174.6, 220.0, 261.6]),
    (130.8, [261.6, 329.6, 392.0]),
    (98.0, [196.0, 246.9, 293.7]),
]


def make(bounds, out):
    drop_end, sketch_end, print_end, paint_end, total = bounds[1], bounds[2], bounds[3], bounds[4], bounds[5]
    n = int(total * SR)
    music = np.zeros(n)
    sfx = np.zeros(n)

    # ---------- música ----------
    beats = np.arange(0, total, BEAT)
    for b in beats:
        bar = int(b // (BEAT * 4)) % 4
        root, chord = CHORDS[bar]
        in_beat = int(round(b / BEAT)) % 4
        if b < drop_end or b >= paint_end:
            continue
        building = b < print_end
        lvl = 0.35 + 0.45 * ((b - drop_end) / max(0.01, print_end - drop_end)) if building else 1.0
        if not building or b >= sketch_end:
            add(music, b, kick(), 0.8 * lvl)
        add(music, b + BEAT / 2, hat(), 0.12 * lvl)
        if not building and in_beat in (1, 3):
            add(music, b, clap(), 0.25)
        add(music, b, bass(root, BEAT * 0.95), 0.45 * lvl)
        add(music, b + (BEAT / 2 if in_beat % 2 else 0), pluck(chord[in_beat % 3] * 2), 0.18 * lvl)
    # sube la tensión antes del golpe
    rl = 1.6
    r = band_noise(int(rl * SR), 300, 9000) * np.linspace(0, 1, int(rl * SR)) ** 2
    add(music, print_end - rl, r, 0.22)
    # GOLPE al empezar el pintado
    hit_n = int(1.6 * SR)
    t = np.arange(hit_n) / SR
    boom = np.sin(2 * np.pi * np.cumsum(40 + 80 * np.exp(-t / 0.08)) / SR) * env_exp(hit_n, 0.5)
    crash = band_noise(hit_n, 2500, 15000) * env_exp(hit_n, 0.45)
    stab = sum(np.sin(2 * np.pi * f * t) for f in [220, 261.6, 329.6, 440]) / 4 * env_exp(hit_n, 0.35)
    add(music, print_end, boom * 1.0 + crash * 0.3 + stab * 0.35, 1.0)
    # SILENCIO total de música al empezar el guiño, después cierre suave
    music[int(paint_end * SR):] = 0
    tail_start = paint_end + 0.85
    add(music, tail_start, pad([220, 261.6, 329.6, 440], total - tail_start + 0.01), 0.25)
    add(music, tail_start, pluck(659.3, 1.2), 0.35)
    add(music, tail_start + 0.3, pluck(880, 1.2), 0.25)

    # ---------- ASMR ----------
    # zumbido del hotend / ventilador
    fan = band_noise(n, 120, 2200)
    fan_env = np.zeros(n)
    fan_env[: int(sketch_end * SR)] = 0.05
    fan_env[int(sketch_end * SR): int(print_end * SR)] = 0.09
    sfx += fan * fan_env
    # gota que cae y se asienta
    pn = int(0.25 * SR)
    t = np.arange(pn) / SR
    plip = np.sin(2 * np.pi * np.cumsum(1400 * np.exp(-t / 0.03) + 220) / SR) * env_exp(pn, 0.05)
    add(sfx, drop_end - 0.05, plip, 0.55)
    # brillo del boceto (barrido suave)
    sw = band_noise(int((sketch_end - drop_end) * SR), 2000, 9000)
    sw *= np.sin(np.linspace(0, np.pi, len(sw))) ** 2
    add(sfx, drop_end, sw, 0.05)
    # motores paso a paso: tonos que cambian con el movimiento
    pl = print_end - sketch_end
    m = int(pl * SR)
    t = np.arange(m) / SR
    seg = np.floor(t / 0.35)
    f = 420 + 160 * np.sin(seg * 1.7) ** 2
    phase = 2 * np.pi * np.cumsum(f) / SR
    motor = (np.sign(np.sin(phase)) * 0.4 + np.sin(phase * 2) * 0.3) * (0.6 + 0.4 * np.abs(np.sin(np.pi * t / 0.35)))
    motor = np.convolve(motor, np.ones(12) / 12, mode="same")
    add(sfx, sketch_end, motor * np.minimum(1, t / 0.2) * np.minimum(1, (pl - t) / 0.2), 0.07)
    # capa que se asienta: clics finitos
    k = sketch_end + 0.17
    while k < print_end - 0.1:
        cn = int(0.02 * SR)
        add(sfx, k, band_noise(cn, 2500, 8000) * env_exp(cn, 0.004), 0.12)
        k += 0.35
    # pincel en el pintado
    for i in range(3):
        bn = int(0.4 * SR)
        brush = band_noise(bn, 1500, 6000) * np.sin(np.linspace(0, np.pi, bn)) ** 2
        add(sfx, print_end + 0.3 + i * 0.45, brush, 0.06)
    # clic final (el guiño)
    cn = int(0.08 * SR)
    t = np.arange(cn) / SR
    click = (band_noise(cn, 1800, 9000) * env_exp(cn, 0.006) + np.sin(2 * np.pi * 1800 * t) * env_exp(cn, 0.02) * 0.5)
    add(sfx, paint_end + 0.85, click, 0.7)

    mix = music * 0.8 + sfx
    mix[: int(0.02 * SR)] *= np.linspace(0, 1, int(0.02 * SR))
    mix[-int(0.3 * SR):] *= np.linspace(1, 0, int(0.3 * SR))
    mix /= np.abs(mix).max() / 0.89
    stereo = np.stack([mix, mix], axis=1)
    # leve apertura estéreo en el ruido de ambiente
    stereo[:, 1] = np.roll(stereo[:, 1], 18)
    pcm = (stereo * 32767).astype("<i2")
    with wave.open(out, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print("ok", out)


if __name__ == "__main__":
    make([0, 1, 6, 12, 17, 20], "public/mambo/audio20.wav")
    make([0, 1, 3, 6, 8, 10], "public/mambo/audio10.wav")
