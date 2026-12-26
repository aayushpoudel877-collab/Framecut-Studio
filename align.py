"""Puts a written script on a voice without AI: a classic speech synthesiser (eSpeak NG) reads the script, then the two recordings are lined up by their sound.
align.py <voice.wav, 16 kHz mono> <script.json, a list of words> <out.json>    align.py get (only fetches what it needs)"""
import ctypes
import json
import re
import sys
import wave

import espeakng_loader
import numpy as np

RATE, HOP = 16000, 320  # 20 ms steps
lib = ctypes.CDLL(espeakng_loader.get_library_path())
rate = lib.espeak_Initialize(2, 0, espeakng_loader.get_data_path().encode(), 0)
heard = []


@ctypes.CFUNCTYPE(ctypes.c_int, ctypes.POINTER(ctypes.c_short), ctypes.c_int, ctypes.c_void_p)
def keep(pcm, n, _):
    if pcm and n:
        heard.append(np.ctypeslib.as_array(pcm, (n,)).copy())
    return 0


lib.espeak_SetSynthCallback(keep)


def speak(word, voice):
    heard.clear()
    lib.espeak_SetVoiceByName(voice)
    text = word.encode() + b"\0"
    lib.espeak_Synth(text, ctypes.c_size_t(len(text)), 0, 1, 0, 1, None, None)
    a = np.concatenate(heard) / 32768.0 if heard else np.zeros(0)
    loud = np.flatnonzero(np.abs(a) > 0.012)  # each word without the silence around it
    a = a[loud[0]:loud[-1] + 1] if len(loud) else np.zeros(rate // 12)
    n = max(HOP, int(len(a) * RATE / rate))
    return np.interp(np.arange(n) * rate / RATE, np.arange(len(a)), a)


def features(a):
    """What the ear uses to tell sounds apart, 50 times a second, with the speaker and the microphone evened out."""
    size, pad = 512, 256
    a = np.pad(np.append(a[:1], a[1:] - 0.95 * a[:-1]), pad)
    n = (len(a) - size) // HOP + 1
    spec = np.abs(np.fft.rfft(np.lib.stride_tricks.sliding_window_view(a, size)[::HOP][:n] * np.hanning(size))) ** 2
    mel = lambda f: 2595 * np.log10(1 + f / 700)
    edge = 700 * (10 ** (np.linspace(mel(120), mel(7600), 28) / 2595) - 1) / (RATE / size)
    k = np.arange(size // 2 + 1)
    bank = np.array([np.clip(np.minimum((k - a0) / (b - a0), (c - k) / (c - b)), 0, None) for a0, b, c in zip(edge, edge[1:], edge[2:])])
    logs = np.log(spec @ bank.T + 1e-8)
    turn = np.cos(np.pi * np.arange(1, 13)[:, None] * (np.arange(26) + 0.5) / 26)
    return logs @ turn.T, logs.max(1)


def even(f, loud):
    f = (f - f.mean(0)) / (f.std(0) + 1e-6)
    d = np.gradient(f, axis=0) if len(f) > 1 else f * 0
    return np.hstack([f, d * 1.6, ((loud - loud.mean()) / (loud.std() + 1e-6))[:, None] * 1.5])


def line_up(A, B, extra, band):
    """The cheapest way through both recordings in order. Worked out one slanted row at a time, inside a band around the straight line."""
    N, M = len(A), len(B)
    rows, p1, p2 = [], (0, np.zeros(0)), (0, np.zeros(0))

    def at(p, i):
        k = i - p[0]
        ok = (k >= 0) & (k < len(p[1]))
        return np.where(ok, p[1][np.clip(k, 0, max(0, len(p[1]) - 1))] if len(p[1]) else np.inf, np.inf)

    for s in range(N + M - 1):
        mid = s * N / (N + M)
        lo, hi = max(0, s - M + 1, int(mid - band)), min(N - 1, s, int(mid + band))
        i = np.arange(lo, hi + 1)
        j = s - i
        cost = np.sqrt(((A[i] - B[j]) ** 2).sum(1)) + extra(i, j)
        three = np.stack([at(p2, i - 1), at(p1, i - 1) + 0.6, at(p1, i) + 0.6])
        move = three.argmin(0).astype(np.uint8)
        best = three.min(0)
        if s == 0:
            best = np.zeros(1)
        rows.append((lo, move))
        p2, p1 = p1, (lo, best + cost)
    i, j, first = N - 1, M - 1, np.zeros(M, int)
    while i > 0 or j > 0:
        first[j] = i
        lo, move = rows[i + j]
        m = move[i - lo] if i and j else (1 if i else 2)
        i -= m != 2
        j -= m != 1
    first[0] = 0
    return first


def main(wav, script, out):
    with wave.open(wav) as w:
        voice = np.frombuffer(w.readframes(w.getnframes()), np.int16) / 32768.0
    words = json.load(open(script, encoding="utf8"))
    raw, loud = features(voice)
    smooth = np.convolve(loud, np.ones(3) / 3, "same")
    quiet, top = np.percentile(smooth, 10), np.percentile(smooth, 92)
    talk = smooth > quiet + (top - quiet) * 0.25
    where = np.flatnonzero(talk)  # the voice without its pauses
    if len(where) < 10:
        sys.exit("No voice was found in this video.")
    gap = np.diff(where, prepend=where[0])
    parts, starts, n = [], [], 0
    for w in words:
        s = speak(re.sub(r"[*_|]", "", w), b"ne" if re.search(r"[\u0900-\u097f]", w) else b"en-us")
        starts.append(n)
        n += max(1, len(s) // HOP)
        parts.append(s[: max(1, len(s) // HOP) * HOP])
    made, tone = features(np.concatenate(parts))
    A, B = even(raw[where], loud[where]), even(made[:n], tone[:n])
    near = np.full(n, 9)
    for s in starts:
        near[max(0, s - 1): s + 2] = 0
    # A pause in the voice should fall between two words of the script
    broke = np.where(gap > 10, 7.0, 0.0)
    first = line_up(A, B, lambda i, j: broke[i] * (near[j] > 0), max(1500, len(A) // 6) if len(A) > 3000 else 10 ** 9)
    at = [int(first[s]) for s in starts] + [len(where)]
    times = []
    for k, w in enumerate(words):
        a, b = at[k], max(at[k] + 1, at[k + 1])
        a = min(a, len(where) - 1)
        b = min(b, len(where))
        jump = np.flatnonzero(gap[a + 1: b] > 10)
        end = a + 1 + int(jump[0]) if len(jump) and b - a - 1 - jump[0] <= 4 else b  # a few frames across a pause belong to the next word
        times.append({"t": w, "s": round(where[a] * 0.02, 3), "e": round((where[max(a, end - 1)] + 1) * 0.02, 3)})
    for a, b in zip(times, times[1:]):
        a["e"] = min(a["e"], b["s"]) if b["s"] > a["s"] else a["e"]
    json.dump({"words": times}, open(out, "w", encoding="utf8"), ensure_ascii=False)


if __name__ == "__main__":
    if sys.argv[1] != "get":
        main(*sys.argv[1:4])
