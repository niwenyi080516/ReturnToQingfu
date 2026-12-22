#!/usr/bin/env python3
"""Cut a small atlas of outdoor shoe recordings by Joseph SARDIN (CC0).

Download the verified original OGG files as noted in FOOTSTEPS.md, then invoke:
    python3 art/pack_footsteps.py /path/to/downloaded-recordings

Requires ffmpeg, NumPy and SciPy. No artificial impulses are generated.
All clip boundaries refer to seconds in the decoded recording, and the
generated atlas's integer offsets / lengths count 24 kHz sample frames.
"""
from pathlib import Path
import sys, wave, json, subprocess, hashlib
import numpy as np
from scipy.signal import butter, sosfiltfilt

RATE = 24000
SOURCES = {
    "0514": "ea02396905f54799b4b52010bae2d632de5b48027c1a6f7de6b3fb87f4015dcf",
    "1318": "c032a95f41eb044950f4c8e9cd1d9372124b98fce13a157798acf093a3e53607",
    "0854": "afdab16180e78ae681480664b05666255e608a387ff4af870bc493c5d2eb1bef",
    "1253": "cd8df6c953492d45b191644d0bbbff98e454b9b678a16ce4f1772c7d60f55f3d",
    "1836": "a831200c753819d7974834d96d5a738c3ab55702d2b3af5e78752090ae885e87",
}
# Keep each recording's natural attack, texture and heel/toe decay, with
# distinct takes rather than repeated copies or pitch variants of one sound.
CUTS = {
    "hard": [
        ("1318", 3.147, 3.375),
        ("1318", 5.601, 5.852),
        ("1318", 6.805, 7.070),
        ("1318", 8.640, 8.900),
        ("0514", 2.141, 2.355),
        ("0514", 5.335, 5.590),
    ],
    "grass": [
        ("1253", 6.945, 7.350),
        ("1253", 19.448, 19.835),
        ("1253", 22.576, 22.935),
        ("0854", 5.005, 5.355),
        ("0854", 13.290, 13.670),
        ("0854", 18.553, 18.925),
    ],
    "land": [("1836", .367, .668)],
}
TARGET_RMS = {"hard": .077, "grass": .067, "land": .093}
BASE = Path(__file__).resolve().parent.parent


def build(folder):
    originals = {}
    for name, sha in SOURCES.items():
        path = folder / (name + ".ogg")
        if hashlib.sha256(path.read_bytes()).hexdigest() != sha:
            raise RuntimeError("Source hash mismatch: " + str(path))
        decoded = subprocess.check_output(
            ["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le",
             "-ac", "1", "-ar", str(RATE), "-"]
        )
        # Remove infra-bass handling/wind while preserving the recorded shoe
        # contact and material texture. No compression, reverb or added noise.
        originals[name] = sosfiltfilt(
            butter(2, 65, fs=RATE, btype="highpass", output="sos"),
            np.frombuffer(decoded, dtype="<f4"),
        )
    buffers, groups = [], {}
    offset = 0
    for group, takes in CUTS.items():
        groups[group] = []
        for name, start, end in takes:
            data = originals[name][round(start * RATE):round(end * RATE)].copy()
            attack = round(RATE * .007)
            release = round(RATE * .040)
            data[:attack] *= np.linspace(0, 1, attack, endpoint=True)**2
            data[-release:] *= np.linspace(1, 0, release, endpoint=True)**2
            gain = min(TARGET_RMS[group] / np.sqrt(np.mean(data**2)), .72 / np.max(np.abs(data)))
            data *= gain
            data = np.round(data * 32767).astype("<i2")
            groups[group].append(dict(offset=offset, length=len(data)))
            buffers.append(data)
            offset += len(data)
    with wave.open(str(BASE / "assets/footsteps.wav"), "wb") as dest:
        dest.setnchannels(1)
        dest.setsampwidth(2)
        dest.setframerate(RATE)
        dest.writeframes(np.concatenate(buffers).tobytes())
    (BASE / "src/footstep-clips.json").write_text(
        json.dumps(dict(sampleRate=RATE, groups=groups), indent=2) + "\n",
        encoding="utf-8",
    )


if __name__ == "__main__":
    build(Path(sys.argv[1]))
