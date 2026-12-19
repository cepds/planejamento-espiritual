"""Synthesize authorized daily text locally using Kokoro, one model per batch."""
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

def chunks(text, limit=200):
    # Bound each input segment before G2P to avoid the model's token limit.
    for paragraph in re.split(r"\n+", text):
        paragraph = paragraph.strip()
        if not paragraph:
            continue
        for sentence in re.split(r"(?<=[.!?;:])\s+", paragraph):
            current = ""
            for word in sentence.split():
                if current and len(current) + len(word) + 1 > limit:
                    yield current
                    current = ""
                if len(word) > limit:
                    raise ValueError("Input word too long")
                current = (current + " " + word).strip()
            if current:
                yield current

def main():
    from kokoro import KPipeline
    from loguru import logger
    import numpy as np
    import soundfile as sf
    logger.remove()
    request = json.load(sys.stdin)
    voice = request["voice"]
    if voice != "pf_dora":
        raise ValueError("Unexpected voice")
    output = Path(request["outputDir"]).resolve()
    output.mkdir(parents=True, exist_ok=True)
    pipeline = KPipeline(lang_code="p", repo_id="hexgrad/Kokoro-82M", device="cpu")
    for plan in request["plans"]:
        filename = plan["filename"]
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}-[a-f0-9]{24}\.mp3", filename):
            raise ValueError("Unexpected filename")
        parts = []
        for segment in chunks(plan["text"]):
            segment_parts = []
            for _, phonemes, audio in pipeline(segment, voice=voice, speed=1.0):
                if len(phonemes) >= 510:
                    raise ValueError("Phoneme limit reached")
                if audio is not None:
                    segment_parts.append(np.asarray(audio, dtype=np.float32).reshape(-1))
            if not segment_parts:
                raise ValueError("No audio for segment")
            parts.extend(segment_parts)
            parts.append(np.zeros(2400, dtype=np.float32))
        if not parts:
            raise ValueError("Empty audio")
        with tempfile.TemporaryDirectory(dir=output) as tmp:
            wav = Path(tmp) / "voice.wav"
            mp3 = Path(tmp) / "voice.mp3"
            sf.write(str(wav), np.concatenate(parts), 24000, subtype="PCM_16")
            subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", str(wav),
                            "-codec:a", "libmp3lame", "-b:a", "96k", str(mp3)], check=True)
            if mp3.stat().st_size < 100:
                raise ValueError("Invalid MP3")
            os.replace(mp3, output / filename)
        print("Kokoro: audio generated for " + plan["date"], flush=True)

if __name__ == "__main__":
    main()
