# 实录脚步声来源 / Recorded footsteps

`assets/footsteps.wav` is a compact collection of real outdoor recordings by
**Joseph SARDIN**, from [BigSoundBank](https://bigsoundbank.com/). Each linked
sound page identifies the author, real outdoor recording and **CC0 / public
domain** release. Editing and redistribution are expressly permitted by the
source. See [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
No campus student recordings, personal data or artificial noise layers are
used.

| ID | Original/License page | Use |
| --- | --- | --- |
| 1318 | [Fast Steps on Concrete](https://bigsoundbank.com/fast-steps-on-concrete-s1318.html) ([OGG](https://bigsoundbank.com/UPLOAD/ogg/1318.ogg?v=d)) | Four natural distinct shoe steps |
| 0514 | [Footsteps, Shoe on Concrete](https://bigsoundbank.com/footsteps-shoe-on-concrete-s0514.html) ([OGG](https://bigsoundbank.com/UPLOAD/ogg/0514.ogg?v=d)) | Two sneaker footfalls |
| 1253 | [Steps in the Grass, Slow](https://bigsoundbank.com/steps-in-the-grass-slow-s1253.html) ([OGG](https://bigsoundbank.com/UPLOAD/ogg/1253.ogg?v=d)) | Three soft grass steps |
| 0854 | [Steps in the short grass](https://bigsoundbank.com/steps-in-the-short-grass-s0854.html) ([OGG](https://bigsoundbank.com/UPLOAD/ogg/0854.ogg?v=d)) | Three additional grass steps |
| 1836 | [Jumping on Concrete #2](https://bigsoundbank.com/jumping-on-concrete-2-s1836.html) ([OGG](https://bigsoundbank.com/UPLOAD/ogg/1836.ogg?v=d)) | Actual two-foot concrete landing |

Asphalt, paving and rubber track sounds use the hard-surface shoe recordings
with different playback/EQ settings in the code; these are acoustical
approximations, **not** separate recordings from actual school pavement, stone,
or EPDM. Grass clips were captured on real grass.

## Rebuild

The official OGG URLs above are the source media URLs embedded in the respective
public HTML audio players. Download them into one local folder and name each
file using its four-digit ID, e.g. `0514.ogg`. Do not commit the full source
recordings. Run:

```sh
python3 art/pack_footsteps.py /path/to/downloaded-recordings
```

The script verifies the SHA-256 of every downloaded source against its fixed
source fingerprint, decodes the mono originals using FFmpeg, samples at 24 kHz,
filters infra-bass, cuts individual events at listed recording times and applies
short end fades/level normalization. There is no synthetic bass or added sound.
Its output contains 13 isolated clips in a single 16-bit PCM WAV (~189 KiB),
and `src/footstep-clips.json` indexes exact integer frame boundaries and the
rate. Runtime contains the atlas rather than depending on third-party URLs.

The primary script requires Python, NumPy, SciPy and FFmpeg; see the hashes
and selected cut timestamps directly in `art/pack_footsteps.py`.
