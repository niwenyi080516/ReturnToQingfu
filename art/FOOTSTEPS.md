# 校园脚步与环境声音

本轮从公开音源和 v1.20.1 重新制作，不是对先前临时 Git 提交的恢复。15 个来源的作者、许可、原链接、分发链接及 SHA-256 在 [campus-audio-sources.json](campus-audio-sources.json)。均由上传作者按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 提供，可以剪辑和随游戏分发。

* **Joseph SARDIN / BigSoundBank**：石阶0606、水泥0514/1318、水泥跑步1319、草地0854/1253、草地跑步1843、水泥双脚落地1835/1836、草地双脚落地1839/1840；自然树冠风0904、灌丛树叶0907。
* **Axeline T. / BigSoundBank 3441**：塑料地面鞋步；经衰减作为操场绿色塑胶、红跑道的近似，不冒充实地EPDM录音。
* **Lisework / Freesound 402801**：真实柏油人行道鞋步，使用FSD50K按文件固定SHA的授权副本。人造足球草皮与草地共用一个声库。
* 未添加学校师生的语音、广播、音乐；风叶并非庆附现场录音。“雨后”不等于正在降雨。

28段真实脚步/落地片段分八个轮换声库。沿用55%默认和此前的−6.02dB脚步削减，随机增益不会增加基准。按角色实际半步和落地事件取声，不按定时器响；脚步对应承重脚所在路面。同伴声音按距离和相机方向定位，22m外静音。两条错开的环境录音根据现有树根和地下通道调节；界面可单独关闭风声，也可静音全部声音，重开音量沿用上次设置。没有第三方运行时请求。试听以本次重建声轨为准，不能用旧混音代替本次渲染。

复现：安装 Python、NumPy、SciPy、FFmpeg；运行 `python3 art/pack_campus_audio.py /tmp/cc0-originals --fetch`，再 `npm test && npm run build`。原始长录音不装入游戏；本地导出裁切时间、响度上限及数字滤波都在脚本中。树声为标准16kHz单声道IMA WAV，最多两个连续音源。

## Rebuilt-candidate native QA (2026-12-23)
`QINGFU_CHROMIUM=/path/to/chrome QINGFU_AUDIO_DIR=/tmp/qingfu-audio node test/campus-sound-audit.mjs` renders both checked-in production play() implementations, without normalizing, on four actual surface coordinates and a shared 21-contact route, with preserved master volume 55%, no ambience under this close-mic audition. See `art/campus-audio-audit.json`: v1.20.1 → this branch RMS −42.63 → −48.19 dBFS; peak −16.31 → −18.80 dBFS. Median rendered attack to 10% of its own peak: 20.33 → 9.75 ms. These are recorded-buffer attack times, not hardware latency. Attenuated near companion/inaudible distant companion, mute, gesture unlock, two real 16-kHz loops, and suspend were independently exercised through a live AudioContext. 600,640 decoded ambient PCM samples match FFmpeg exactly. No physical device speakers or location-specific audio recording are claimed.
