#!/usr/bin/env python3
"""
The garden's own music: an original, slow romantic piece for piano, soft strings and a celesta,
composed here as notes and rendered with additive synthesis (no samples, no outside sounds).

    python3 tools/compose.py            # writes public/music/garden-theme.mp3 (needs numpy and ffmpeg)
    python3 tools/compose.py --wav x.wav  # also keeps the uncompressed render

D major, 68 beats a minute, about five and a half minutes:
  intro (4 bars) . A (16) . B (16) . A again, fuller (16) . bridge in B minor (8) . B, the climax (16)
  . A, softly (8) . ending (8), slowing down, then the last chord rings out.
The end fades to silence so the loop on the page starts again quietly.
"""
import argparse, os, subprocess, sys, tempfile, wave
import numpy as np

SR = 44100
BPM = 68
RNG = np.random.default_rng(29)

# ---------------------------------------------------------------- pitches and chords
PC = {'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6, 'G': 7,
      'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11}


def midi(name):            # 'F#5' -> 78
    return 12 * (int(name[-1]) + 1) + PC[name[:-1]]


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


CHORDS = {                 # chord tones, bass note
    'D': ('D F# A', 'D'), 'A/C#': ('A C# E', 'C#'), 'Bm': ('B D F#', 'B'), 'G': ('G B D', 'G'),
    'D/F#': ('D F# A', 'F#'), 'Em7': ('E G B D', 'E'), 'Em': ('E G B', 'E'), 'A': ('A C# E', 'A'),
    'Asus': ('A D E', 'A'), 'F#m': ('F# A C#', 'F#'), 'D7/C': ('D F# A C', 'C'), 'G/B': ('G B D', 'B'),
    'F#7': ('F# A# C# E', 'F#'), 'F#sus': ('F# B C#', 'F#'), 'F#': ('F# A# C#', 'F#'),
}


def chord_pcs(c):
    tones, bass = CHORDS[c]
    return [PC[t] for t in tones.split()], PC[bass]


# ---------------------------------------------------------------- the score
A_BARS = ['D', 'A/C#', 'Bm', 'G', 'D/F#', 'G', 'Em7', ['Asus', 'A']]
A_MEL1 = [
    [('F#5', 0, 1.5), ('E5', 1.5, .5), ('D5', 2, 1), ('A4', 3, 1)],
    [('C#5', 0, 1.5), ('D5', 1.5, .5), ('E5', 2, 2)],
    [('D5', 0, 1.5), ('C#5', 1.5, .5), ('B4', 2, 1), ('F#4', 3, 1)],
    [('G4', 0, 1), ('A4', 1, 1), ('B4', 2, 1), ('D5', 3, 1)],
    [('F#5', 0, 1.5), ('E5', 1.5, .5), ('D5', 2, 1), ('A5', 3, 1)],
    [('G5', 0, 1.5), ('F#5', 1.5, .5), ('E5', 2, 1), ('D5', 3, 1)],
    [('E5', 0, 1), ('G5', 1, 1), ('F#5', 2, 1), ('E5', 3, 1)],
    [('E5', 0, 2), ('C#5', 2, 1), ('A4', 3, 1)],
]
A_MEL2 = A_MEL1[:6] + [
    [('G5', 0, 1), ('F#5', 1, 1), ('E5', 2, 1), ('D5', 3, .5), ('E5', 3.5, .5)],
    [('E5', 0, 1), ('D5', 1, 1), ('C#5', 2, 1), ('E5', 3, 1)],
]
B_BARS = ['G', 'A', 'F#m', 'Bm', 'Em', 'A', 'D', 'D7/C', 'G/B', 'A', 'F#m', 'Bm', 'Em7', 'F#7', 'Bm', ['Asus', 'A']]
B_MEL = [
    [('B4', 0, 1), ('D5', 1, 1), ('G5', 2, 1.5), ('F#5', 3.5, .5)],
    [('E5', 0, 1), ('C#5', 1, 1), ('A5', 2, 2)],
    [('A5', 0, 1.5), ('G5', 1.5, .5), ('F#5', 2, 2)],
    [('F#5', 0, 1), ('D5', 1, 1), ('B4', 2, 1), ('D5', 3, 1)],
    [('E5', 0, 1), ('G5', 1, 1), ('B5', 2, 1.5), ('A5', 3.5, .5)],
    [('A5', 0, 1), ('G5', 1, 1), ('E5', 2, 1), ('C#5', 3, 1)],
    [('D5', 0, 1.5), ('E5', 1.5, .5), ('F#5', 2, 2)],
    [('F#5', 0, 1), ('E5', 1, 1), ('D5', 2, 1), ('C5', 3, 1)],
    [('B4', 0, 1), ('D5', 1, 1), ('G5', 2, 1.5), ('F#5', 3.5, .5)],
    [('E5', 0, 1), ('F#5', 1, 1), ('A5', 2, 2)],
    [('A5', 0, 1.5), ('B5', 1.5, .5), ('A5', 2, 1), ('F#5', 3, 1)],
    [('F#5', 0, 1.5), ('E5', 1.5, .5), ('D5', 2, 2)],
    [('G5', 0, 1), ('F#5', 1, 1), ('E5', 2, 1), ('D5', 3, 1)],
    [('C#5', 0, 1), ('E5', 1, 1), ('A#4', 2, 1), ('C#5', 3, 1)],
    [('D5', 0, 1.5), ('C#5', 1.5, .5), ('B4', 2, 2)],
    [('A4', 0, 1), ('B4', 1, 1), ('C#5', 2, 1), ('E5', 3, 1)],
]
C_BARS = ['Bm', 'G', 'D', 'A', 'Bm', 'G', 'Em', ['F#sus', 'F#']]
C_MEL = [
    [('F#5', 0, 3), ('E5', 3, 1)],
    [('D5', 0, 3), ('B4', 3, 1)],
    [('A4', 0, 2), ('D5', 2, 1), ('F#5', 3, 1)],
    [('E5', 0, 4)],
    [('F#5', 0, 1.5), ('G5', 1.5, .5), ('F#5', 2, 1), ('D5', 3, 1)],
    [('B5', 0, 2), ('A5', 2, 1), ('G5', 3, 1)],
    [('G5', 0, 1.5), ('F#5', 1.5, .5), ('E5', 2, 2)],
    [('B4', 0, 1), ('C#5', 1, 1), ('A#4', 2, 1), ('C#5', 3, 1)],
]
O_BARS = ['G', 'A', 'Bm', 'G', 'Em7', 'A', 'D', 'D']
O_MEL = [
    [('D5', 0, 2), ('B4', 2, 2)],
    [('C#5', 0, 2), ('E5', 2, 2)],
    [('D5', 0, 3), ('F#5', 3, 1)],
    [('G5', 0, 2), ('D5', 2, 2)],
    [('E5', 0, 2), ('G5', 2, 1), ('F#5', 3, 1)],
    [('E5', 0, 4)],
    [('D5', 0, 8)],
    [],
]

# each section: chords, melody, and how it is played
#   mel/lh/rh/pad/cel: loudness of the melody, left-hand broken chords, soft right-hand chords,
#   strings and celesta sparkles (0 = silent);  dbl: melody doubled an octave below;  lh: 'arp8' | 'arp4' | 'roll'
SECTIONS = [
    dict(name='intro', bars=['D', 'Bm', 'G', ['Asus', 'A']], mel=None, v=0, lhs='roll', lh=.3, rh=0, pad=.5, cel=.3, celarp=True),
    dict(name='A', bars=A_BARS * 2, mel=A_MEL1 + A_MEL2, v=.55, lhs='arp8', lh=.3, rh=0, pad=.16, cel=0),
    dict(name='B', bars=B_BARS, mel=B_MEL, v=.6, lhs='arp8', lh=.33, rh=.2, pad=.42, cel=0),
    dict(name='A2', bars=A_BARS * 2, mel=A_MEL1 + A_MEL2, v=.6, dbl=.42, lhs='arp8', lh=.34, rh=0, pad=.5, cel=.2),
    dict(name='bridge', bars=C_BARS, mel=C_MEL, v=.5, lhs='arp4', lh=.3, rh=0, pad=.55, cel=0),
    dict(name='B2', bars=B_BARS, mel=B_MEL, v=.7, dbl=.5, lhs='arp8', lh=.4, bassoct=.35, rh=.26, pad=.8, cel=.22),
    dict(name='A3', bars=A_BARS, mel=A_MEL2, v=.45, lhs='arp4', lh=.27, rh=0, pad=.14, cel=0),
    dict(name='end', bars=O_BARS, mel=O_MEL, v=.42, lhs='arp4', lh=.25, rh=0, pad=.42, cel=.18, last=True),
]
TOTAL_BARS = sum(len(s['bars']) for s in SECTIONS)

# ---------------------------------------------------------------- time: a slight slowing at the very end
STEP = 1 / 16
_beats = np.arange(0, TOTAL_BARS * 4 + 64, STEP)
_rit = np.clip((_beats - (TOTAL_BARS - 6) * 4) / 24, 0, 1)
_rit = _rit * _rit * (3 - 2 * _rit)
_sec_per_beat = 60 / BPM / (1 - 0.2 * _rit)
_times = np.concatenate([[0], np.cumsum(_sec_per_beat[:-1] * STEP)])


def t_of(beat):
    return float(np.interp(beat, _beats, _times))


# ---------------------------------------------------------------- instruments
def piano(f, vel, hold, rel=0.22):
    """additive piano tone: inharmonic partials, two slightly detuned strings, two-stage decay"""
    t60 = np.clip(15 * (f / 65.0) ** -0.55, 1.6, 15)
    tau2 = t60 / 6.9
    tau1 = tau2 / 5
    length = min(hold + rel * 6, t60 * 0.9) if hold < t60 else t60 * 0.9
    n = int(length * SR)
    t = np.arange(n) / SR
    bright = 0.34 - 0.2 * vel                    # louder notes are brighter
    x = 1 / 7.3                                  # where the hammer strikes the string
    out = np.zeros(n)
    B = 2.2e-4
    npart = int(min(24, 11000 / f))
    det = RNG.uniform(0.3, 0.9) * 1e-2 / 12      # cents between the two strings, in octaves
    for k in range(1, max(npart, 1) + 1):
        fk = k * f * np.sqrt(1 + B * k * k)
        if fk > 12000:
            break
        a = k ** -1.0 * np.exp(-(k - 1) * bright) * abs(np.sin(np.pi * k * x)) / np.sin(np.pi * x)
        s = 1 + 0.22 * (k - 1)
        env = 0.62 * np.exp(-t * s / tau1) + 0.38 * np.exp(-t * s / tau2)
        ph = RNG.uniform(0, 2 * np.pi)
        tone = np.sin(2 * np.pi * fk * 2 ** det * t + ph) + np.sin(2 * np.pi * fk * 2 ** -det * t + ph * 0.7)
        out += a * env * tone * 0.5
    # a breath of hammer noise
    nn = min(n, int(0.025 * SR))
    noise = RNG.standard_normal(nn) * np.exp(-np.arange(nn) / (0.004 * SR))
    w = max(2, int(SR / (f * 6)))
    noise = np.convolve(noise, np.ones(w) / w, mode='same')
    out[:nn] += noise * 0.07 * vel
    # attack, and the damper after the key is let go
    att = min(n, int(0.003 * SR))
    out[:att] *= 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, att))
    hn = int(hold * SR)
    if hn < n:
        out[hn:] *= np.exp(-(t[hn:] - hold) / rel)
    return out * vel ** 1.6


def strings(f, amp, length, att=1.1, rel=1.4):
    """a soft string pad: three gently detuned saw-like voices, filtered, with slow vibrato"""
    n = int((length + rel) * SR)
    t = np.arange(n) / SR
    env = np.minimum(1, t / att) ** 2
    env = env * np.where(t > length, np.exp(-(t - length) / (rel / 3)), 1.0)
    vib = 1 + 0.0016 * np.sin(2 * np.pi * 4.7 * t + RNG.uniform(0, 6))
    out = np.zeros(n)
    for cents in (-7, 0, 6):
        fv = f * 2 ** (cents / 1200)
        phase = 2 * np.pi * np.cumsum(fv * vib) / SR + RNG.uniform(0, 6)
        for k in range(1, 11):
            if k * fv > 5000:
                break
            out += np.sin(k * phase) * (1 / k) * np.exp(-(k - 1) * 0.28)
    return out * env * amp / 3


def celesta(f, vel):
    """bell-like celesta / music box"""
    n = int(2.6 * SR)
    t = np.arange(n) / SR
    out = (np.sin(2 * np.pi * f * t) * np.exp(-t / 0.9)
           + 0.16 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.35)
           + 0.1 * np.sin(2 * np.pi * 4 * f * t) * np.exp(-t / 0.18)
           + 0.03 * np.sin(2 * np.pi * 5.4 * f * t) * np.exp(-t / 0.08))
    att = int(0.002 * SR)
    out[:att] *= np.linspace(0, 1, att)
    return out * vel ** 1.4


# ---------------------------------------------------------------- arrangement -> events
def lh_voicing(c, prev_bass):
    pcs, bpc = chord_pcs(c)
    cands = [m for m in range(36, 52) if m % 12 == bpc]
    bass = min(cands, key=lambda m: abs(m - prev_bass) + (3 if m < 40 else 0))
    ups = sorted(m for m in range(bass + 6, bass + 28) if m % 12 in pcs)
    v = [bass] + ups[:4]
    while len(v) < 5:
        v.append(v[-1] + 12)
    return v


def spans(bars):
    """(chord, first beat, beats) for every chord, two per bar where a bar holds two"""
    out = []
    for b, c in enumerate(bars):
        if isinstance(c, list):
            out += [(c[0], b * 4, 2), (c[1], b * 4 + 2, 2)]
        else:
            out.append((c, b * 4, 4))
    return out


def arrange():
    ev = []          # (instrument, beat, midi, vel, hold_beats)
    bar0 = 0
    prev_bass = 50
    for sec in SECTIONS:
        bars = sec['bars']
        nb = len(bars)
        for (c, b, nbeats) in spans(bars):
            gb = bar0 * 4 + b
            v = lh_voicing(c, prev_bass)
            prev_bass = v[0]
            end = gb + nbeats
            last = sec.get('last') and gb >= (bar0 + nb - 2) * 4
            # left hand
            if sec['lhs'] == 'roll' or last:
                for j, m in enumerate(v[:4]):
                    ev.append(('pno', gb + j * 0.12, m, sec['lh'] * (1.1 - j * 0.05), end - gb - j * 0.12 + (4 if last else 0.3)))
            else:
                pat = [0, 1, 2, 3, 4, 3, 2, 1] if sec['lhs'] == 'arp8' else [0, 2, 3, 2]
                step = 4 / len(pat)
                for j in range(int(nbeats / step)):
                    beat = gb + j * step
                    vel = sec['lh'] * (1.12 if j == 0 else (0.95 if j % 2 == 0 else 0.84))
                    ev.append(('pno', beat, v[pat[j % len(pat)]], vel, end - beat + 0.25))   # sustain pedal: ring to the chord change
                if sec.get('bassoct'):
                    ev.append(('pno', gb, v[0] - 12, sec['bassoct'], nbeats + 0.25))
            # soft right-hand chord tones under the melody
            if sec['rh']:
                pcs, _ = chord_pcs(c)
                rh = sorted(m for m in range(57, 69) if m % 12 in pcs)[:3]
                for beat in (gb, gb + 2) if nbeats == 4 else (gb,):
                    for m in rh:
                        ev.append(('pno', beat + 0.02, m, sec['rh'], 1.9))
            # strings
            if sec['pad']:
                pcs, bpc = chord_pcs(c)
                pv = sorted(m for m in range(50, 70) if m % 12 in pcs)[:4]
                pv.append(min(m for m in range(38, 50) if m % 12 == bpc))
                for m in pv:
                    ev.append(('str', gb, m, sec['pad'] * (0.6 if m < 50 else 1), nbeats + (6 if last else 0)))
            # celesta: a rising-falling arpeggio in the intro, scattered sparkles elsewhere
            if sec['cel']:
                pcs, _ = chord_pcs(c)
                hi = sorted(m for m in range(81, 98) if m % 12 in pcs)
                if sec.get('celarp'):
                    pat = [0, 1, 2, 3, 2, 1, 2, 3]
                    for j in range(int(nbeats * 2)):
                        ev.append(('cel', gb + j * 0.5, hi[pat[j % 8] % len(hi)], sec['cel'] * (1 if j % 2 == 0 else 0.75), 1))
                else:
                    for j in range(int(nbeats * 2)):
                        if RNG.random() < 0.22:
                            ev.append(('cel', gb + j * 0.5 + 0.25, hi[RNG.integers(len(hi))], sec['cel'] * RNG.uniform(0.6, 1), 1))
        # melody, shaped in 8-bar phrases (swelling toward bar 6, easing at the end)
        if sec['mel']:
            for bi, notes in enumerate(sec['mel']):
                for (nm, st, du) in notes:
                    gb = (bar0 + bi) * 4 + st
                    ph = ((bi % 8) + st / 4) / 8
                    shape = 0.86 + 0.2 * np.sin(np.pi * min(ph * 1.15, 1)) + (0.05 if st == 0 else 0)
                    vel = sec['v'] * shape * RNG.uniform(0.95, 1.04)
                    hold = du * 1.04 + (2 if sec.get('last') and bi >= 6 else 0)
                    ev.append(('pno', gb, midi(nm), vel, hold))
                    if sec.get('dbl'):
                        ev.append(('pno', gb + 0.01, midi(nm) - 12, sec['dbl'] * shape, hold))
        bar0 += nb
    # the last chord's high sparkle
    for j, nm in enumerate(['D6', 'F#6', 'A6', 'D7']):
        ev.append(('cel', (TOTAL_BARS - 2) * 4 + 0.5 + j * 0.5, midi(nm), 0.22, 1))
    return ev


def check_harmony():
    """prints any melody note that is not in its chord (passing notes are expected; wrong keys are not)"""
    scale = {PC[x] for x in 'D E F# G A B C#'.split()}
    bar0 = 0
    for sec in SECTIONS:
        if sec['mel']:
            sp = spans(sec['bars'])
            for bi, notes in enumerate(sec['mel']):
                for (nm, st, du) in notes:
                    gb = bi * 4 + st
                    c = [x for x in sp if x[1] <= gb < x[1] + x[2]][0][0]
                    pcs, _ = chord_pcs(c)
                    p = midi(nm) % 12
                    if p not in pcs:
                        tag = 'passing' if p in scale else 'CHROMATIC'
                        print(f'  {sec["name"]:6} bar {bi + 1:2} beat {st + 1:<4} {nm:4} over {c:6} {tag}')
        bar0 += len(sec['bars'])


# ---------------------------------------------------------------- render
def render():
    ev = arrange()
    end_t = t_of(TOTAL_BARS * 4) + 8
    N = int(end_t * SR)
    dry = np.zeros((2, N), np.float32)
    send = np.zeros((2, N), np.float32)
    energy = {'pno': 0.0, 'str': 0.0, 'cel': 0.0}
    sends = {'pno': 0.26, 'str': 0.5, 'cel': 0.55}
    gains = {'pno': 1.0, 'str': 0.075, 'cel': 0.24}
    for (ins, beat, m, vel, hold) in ev:
        t0 = t_of(beat) + (RNG.normal(0, 0.007) if ins == 'pno' else 0)
        t0 = max(0.0, t0)
        dur = t_of(beat + hold) - t_of(beat)
        f = hz(m)
        if ins == 'pno':
            x = piano(f, min(vel, 1), dur)
            pan = np.clip((m - 62) / 40, -0.55, 0.55)
        elif ins == 'str':
            x = strings(f, vel, dur)
            pan = RNG.uniform(-0.35, 0.35)
        else:
            x = celesta(f, vel)
            pan = RNG.uniform(-0.6, 0.6)
        x = x * gains[ins]
        energy[ins] += float((x ** 2).sum())
        i0 = int(t0 * SR)
        i1 = min(N, i0 + len(x))
        x = x[:i1 - i0]
        L, R = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        dry[0, i0:i1] += x * L
        dry[1, i0:i1] += x * R
        send[0, i0:i1] += x * L * sends[ins]
        send[1, i0:i1] += x * R * sends[ins]
    tot = sum(energy.values())
    print('  share of energy: ' + ', '.join(f'{k} {v / tot:.0%}' for k, v in energy.items()))
    return dry, send, ev


def impulse(seconds=3.8):
    """a stereo hall: soft early reflections, then a tail that darkens as it fades"""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    ir = np.zeros((2, n))
    nfft = 1 << (n - 1).bit_length()
    freqs = np.fft.rfftfreq(nfft, 1 / SR)
    for ch in range(2):
        w = RNG.standard_normal(nfft)
        W = np.fft.rfft(w)
        low = np.fft.irfft(W * (freqs < 2500), nfft)[:n]
        high = np.fft.irfft(W * (freqs >= 2500), nfft)[:n]
        tail = low * np.exp(-6.91 * t / 3.3) + 0.6 * high * np.exp(-6.91 * t / 1.2)
        tail *= np.minimum(1, t / 0.06)                       # the tail builds up over the first 60 ms
        pre = int(0.022 * SR)
        ir[ch, pre:] = tail[:n - pre]
        for d, g in [(0.011, .5), (0.019, .35), (0.027, .3), (0.041, .22), (0.053, .16)]:
            ir[ch, int((d + RNG.uniform(-.002, .002)) * SR)] += g * RNG.choice([-1, 1])
    return ir / np.sqrt((ir ** 2).sum() / 2)


def convolve(x, h):
    n = len(x) + len(h) - 1
    nfft = 1 << (n - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, nfft) * np.fft.rfft(h, nfft), nfft)[:len(x)]


def master(dry, send):
    ir = impulse()
    wet = np.stack([convolve(send[c], ir[c]) for c in range(2)])
    mix = dry + wet * 0.9
    ref = np.percentile(np.abs(mix), 99.95)
    mix = np.tanh(mix / ref * 0.9)                              # soft limit of the rare loud peaks
    mix *= 0.89 / np.abs(mix).max()                             # peak at -1 dBFS
    n = mix.shape[1]
    fade_in = int(0.4 * SR)
    mix[:, :fade_in] *= np.linspace(0, 1, fade_in)
    fade_out = int(7 * SR)
    mix[:, n - fade_out:] *= np.linspace(1, 0, fade_out) ** 2
    return mix


def write_wav(path, mix):
    pcm = (np.clip(mix.T, -1, 1) * 32767).astype('<i2')
    with wave.open(path, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=os.path.join(os.path.dirname(__file__), '..', 'public', 'music', 'garden-theme.mp3'))
    ap.add_argument('--wav', default=None)
    a = ap.parse_args()
    print(f'{TOTAL_BARS} bars, {t_of(TOTAL_BARS * 4):.0f} s; melody notes outside their chord:')
    check_harmony()
    dry, send, ev = render()
    print(f'{len(ev)} notes rendered')
    mix = master(dry, send)
    wav = a.wav or tempfile.mktemp(suffix='.wav')
    write_wav(wav, mix)
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-codec:a', 'libmp3lame', '-q:a', '4',
                    '-metadata', 'title=Our Garden (theme)', '-metadata', 'comment=original, made by tools/compose.py', a.out], check=True)
    if not a.wav:
        os.remove(wav)
    print('wrote', os.path.abspath(a.out), f'{os.path.getsize(a.out) / 1e6:.1f} MB')


if __name__ == '__main__':
    sys.exit(main())
