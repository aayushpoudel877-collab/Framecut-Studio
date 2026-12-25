"""Finds the people in raw RGB frames from stdin and writes one grey picture per frame to stdout (white = person).
Usage: person.py model.onnx width height   Lines starting with STATUS go to stderr."""
import os
import sys
import urllib.request

import numpy as np

URL = "https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2net_human_seg.onnx"
SIZE = 175997641
path, W, H = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])


def status(text):
    print("STATUS " + text, file=sys.stderr, flush=True)


if not os.path.exists(path) or os.path.getsize(path) != SIZE:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    part = path + ".part"
    urllib.request.urlretrieve(URL, part, lambda n, b, t: n % 200 == 0 and status(f"Downloading the people finder, once ({min(100, n * b * 100 // t)}%)"))
    if os.path.getsize(part) != SIZE:
        sys.exit("The people finder did not download completely. Check the internet and try again.")
    os.replace(part, path)

import onnxruntime as ort  # noqa: E402

opts = ort.SessionOptions()
opts.intra_op_num_threads = max(2, (os.cpu_count() or 4) // 2)
opts.enable_mem_pattern = False  # the graphics card needs this off
N = 320


def load(where):
    n = ort.InferenceSession(path, opts, providers=where)
    n.run(None, {n.get_inputs()[0].name: np.zeros((1, 3, N, N), np.float32)})
    return n


try:  # any graphics card with DirectX 12, about three times faster
    net = load(["DmlExecutionProvider", "CPUExecutionProvider"])
except Exception:
    net = load(["CPUExecutionProvider"])
name, first = net.get_inputs()[0].name, net.get_outputs()[0].name


def index(a, b):  # positions for resizing by blending neighbours
    x = np.clip((np.arange(b) + 0.5) * a / b - 0.5, 0, a - 1)
    lo = np.floor(x).astype(int)
    return lo, np.minimum(lo + 1, a - 1), (x - lo).astype(np.float32)


def resize(img, h, w):
    (y0, y1, fy), (x0, x1, fx) = index(img.shape[0], h), index(img.shape[1], w)
    fy, fx = fy[:, None], fx[None, :]
    if img.ndim == 3:
        fy, fx = fy[..., None], fx[..., None]
    rows = img[y0] * (1 - fy) + img[y1] * fy
    return rows[:, x0] * (1 - fx) + rows[:, x1] * fx


def box(a, r):  # average over a square, quickly
    p = np.pad(a, ((r + 1, r), (r + 1, r)), mode="edge").cumsum(0).cumsum(1)
    k = 2 * r + 1
    return (p[k:, k:] - p[:-k, k:] - p[k:, :-k] + p[:-k, :-k]) / (k * k)


def snap(mask, grey, r=8, eps=2e-4):  # guided filter: pulls the soft edge onto the real outline and hair
    g, m = grey.astype(np.float64), mask.astype(np.float64)
    mg, mm = box(g, r), box(m, r)
    a = (box(g * m, r) - mg * mm) / (box(g * g, r) - mg * mg + eps)
    return box(a, r) * g + box(mm - a * mg, r)


def find(frame):
    small = resize(frame.astype(np.float32), N, N)
    small = small / max(small.max(), 1)
    x = ((small - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]).astype(np.float32).transpose(2, 0, 1)[None]
    y = net.run([first], {name: x})[0][0, 0]
    y = np.clip(y, 0, 1)
    grey = frame @ np.array([0.299, 0.587, 0.114]) / 255
    m = snap(resize(y, H, W), grey)
    return np.clip((m - 0.25) / 0.5, 0, 1).astype(np.float32)


status("Finding the person")
size = W * H * 3
out = sys.stdout.buffer


def emit(m):
    out.write((m * 255).astype(np.uint8).tobytes())
    out.flush()


# Every second frame is worked out; the one between is the average, unless the picture changed too much
held, before, last = None, None, None
while True:
    raw = sys.stdin.buffer.read(size)
    if len(raw) < size:
        break
    frame = np.frombuffer(raw, np.uint8).reshape(H, W, 3)
    if last is None:
        last, before = find(frame), frame
        emit(last)
    elif held is None and np.abs(frame[::8, ::8].astype(int) - before[::8, ::8]).mean() < 14:
        held = frame
    else:
        now = find(frame)
        if held is not None:
            emit((last + now) / 2)
        emit(now)
        last, before, held = now, frame, None
if held is not None:
    emit(find(held))
