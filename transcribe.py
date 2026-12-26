"""Speech to timed words. Usage: transcribe.py audio.wav out.json language model, or transcribe.py get model to only download the model"""
import json
import os
import sys

sys.stdout.reconfigure(encoding="utf-8")
if sys.argv[1] == "get":  # the installer. The same files as below, but with a progress bar
    import huggingface_hub
    from faster_whisper.utils import _MODELS

    huggingface_hub.snapshot_download(_MODELS[sys.argv[2]], allow_patterns=["config.json", "preprocessor_config.json", "model.bin", "tokenizer.json", "vocabulary.*"])
    sys.exit()
audio, out, language, model_name = sys.argv[1:5]

print("STATUS Loading the speech model (the first time, it downloads)", flush=True)
from faster_whisper import WhisperModel  # noqa: E402

model = WhisperModel(model_name, device="cpu", compute_type="int8", cpu_threads=max(4, (os.cpu_count() or 8) // 2))
print("STATUS Listening", flush=True)
segments, info = model.transcribe(
    audio,
    language=None if language == "auto" else language,
    word_timestamps=True,
    vad_filter=True,
    condition_on_previous_text=False,  # stops one mistake repeating through the whole clip
    temperature=[0, 0.4],  # the default retries unclear passages six times, which takes minutes
)
words, unclear = [], 0
for seg in segments:
    if seg.compression_ratio > 2.4:  # the same sound over and over: the model is lost, not hearing words
        unclear += 1
        continue
    words += [{"t": w.word.strip(), "s": round(w.start, 3), "e": round(w.end, 3)} for w in seg.words or []]
    print(f"PROGRESS {min(seg.end / max(info.duration, 0.1), 1):.3f}", flush=True)
with open(out, "w", encoding="utf-8") as f:
    json.dump({"language": info.language, "words": words, "unclear": unclear}, f, ensure_ascii=False)
