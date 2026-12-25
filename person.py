"""Finds the people in raw RGB frames from stdin and writes one grey picture per frame to stdout (white = person).
Usage: person.py width height [person|subject]   "subject" finds whatever stands out, such as a pet or a product.
person.py get   only downloads what finding people needs.   Lines starting with STATUS go to stderr."""
import os
import sys
import urllib.request

import numpy as np

REMBG = "https://github.com/danielgatis/rembg/releases/download/v0.0.0/"
FILES = {
    "rvm_mobilenetv3_fp32.onnx": ("https://github.com/PeterL1n/RobustVideoMatting/releases/download/v1.0.0/", 14975696),
    "u2net_human_seg.onnx": (REMBG, 175997641),
    "silueta.onnx": (REMBG, 44173029),
}
CACHE = os.path.join(os.path.expanduser("~"), ".cache")
job = sys.argv[1]
W, H = (0, 0) if job == "get" else (int(job), int(sys.argv[2]))
who = sys.argv[3] if len(sys.argv) > 3 else "person"


def status(text):
    print("STATUS " + text, file=sys.stderr, flush=True)


def fetch(name):  # the file's place on this PC, downloaded once
    url, size = FILES[name]
    path = os.path.join(CACHE, "caption-panel", name)
    for p in (os.path.join(CACHE, "hyperframes", "background-removal", "models", name), path):
        if os.path.exists(p) and os.path.getsize(p) == size:
            return p
    os.makedirs(os.path.dirname(path), exist_ok=True)
    part = path + ".part"
    urllib.request.urlretrieve(url + name, part, lambda n, b, t: n % 200 == 0 and status(f"Downloading the cutout finder, once ({min(100, n * b * 100 // t)}%)"))
    if os.path.getsize(part) != size:
        sys.exit("The cutout finder did not download completely. Check the internet and try again.")
    os.replace(part, path)
    return path


still = fetch("u2net_human_seg.onnx" if who == "person" else "silueta.onnx")
video = fetch("rvm_mobilenetv3_fp32.onnx") if who == "person" else None
if job == "get":
    sys.exit()

import onnxruntime as ort  # noqa: E402

opts = ort.SessionOptions()
opts.intra_op_num_threads = max(2, (os.cpu_count() or 4) // 2)
opts.enable_mem_pattern = False  # the graphics card needs this off
opts.log_severity_level = 3
N = 320
start = [np.zeros((1, 1, 1, 1), np.float32)] * 4


def load(path, probe):  # any graphics card with DirectX 12, about three times faster than the processor
    for where in (["DmlExecutionProvider", "CPUExecutionProvider"], ["CPUExecutionProvider"]):
        try:
            n = ort.InferenceSession(path, opts, providers=where)
            probe(n)
            return n
        except Exception as e:
            why = e
    raise why


def follow(net, frame, memory):  # the video finder: soft hair, steady from frame to frame
    x = (frame.astype(np.float32) / 255).transpose(2, 0, 1)[None]
    r = net.run(["pha", "r1o", "r2o", "r3o", "r4o"], {"src": x, "r1i": memory[0], "r2i": memory[1], "r3i": memory[2], "r4i": memory[3], "downsample_ratio": np.array([min(1, 512 / max(W, H))], np.float32)})
    return r[0][0, 0], r[1:]


status("Finding the person" if who == "person" else "Finding the subject")
net = load(still, lambda n: n.run(None, {n.get_inputs()[0].name: np.zeros((1, 3, N, N), np.float32)}))
name, first = net.get_inputs()[0].name, net.get_outputs()[0].name
rvm = video and load(video, lambda n: follow(n, np.zeros((H, W, 3), np.uint8), start))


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


def find(frame):  # the finder for single pictures: people of any size, in any position
    small = resize(frame.astype(np.float32), N, N)
    small = small / max(small.max(), 1)
    x = ((small - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]).astype(np.float32).transpose(2, 0, 1)[None]
    y = net.run([first], {name: x})[0][0, 0]
    y = np.clip(y, 0, 1)
    grey = frame @ np.array([0.299, 0.587, 0.114]) / 255
    m = snap(resize(y, H, W), grey)
    return np.clip((m - 0.25) / 0.5, 0, 1).astype(np.float32)


def jump(a, b):  # how much the picture changed
    return np.abs(a[::8, ::8].astype(int) - b[::8, ::8]).mean()


def one_by_one(block):  # every second frame is worked out; the one between is the average, unless the picture changed too much
    out = [None] * len(block)
    for i in range(0, len(block), 2):
        out[i] = find(block[i])
    for i in range(1, len(block), 2):
        near = i + 1 < len(block) and jump(block[i - 1], block[i]) < 14 and jump(block[i], block[i + 1]) < 14
        out[i] = (out[i - 1] + out[i + 1]) / 2 if near else find(block[i])
    return out


size, out, memory, last, ended = W * H * 3, sys.stdout.buffer, start, None, False
while not ended:
    block = []
    while len(block) < 15:
        raw = sys.stdin.buffer.read(size)
        if len(raw) < size:
            ended = True
            break
        block.append(np.frombuffer(raw, np.uint8).reshape(H, W, 3))
    if not block:
        break
    done = None
    if rvm:
        done = []
        for frame in block:
            if last is None or jump(frame, last) > 30:  # a new shot: forget the old one, and look a few times to settle
                memory = start
                for _ in range(4):
                    memory = follow(rvm, frame, memory)[1]
            mask, memory = follow(rvm, frame, memory)
            done.append(mask)
            last = frame
        # The video finder misses people who are small or lying down, so the other one checks a frame of every block
        k = len(block) // 2
        seen = find(block[k])
        if seen.sum() > W * H * 0.004 and np.minimum(seen, done[k]).sum() < seen.sum() * 0.6:
            done = None
    for m in done or one_by_one(block):
        out.write((np.clip(m, 0, 1) * 255).astype(np.uint8).tobytes())
    out.flush()
