export class Footsteps {
  ctx?: AudioContext
  noise?: AudioBuffer
  volume = 0.55
  unlock() {
    if (!window.AudioContext || !this.volume) return
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.26, this.ctx.sampleRate)
      const data = this.noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    void this.ctx.resume()
  }
  play(surface: string, heavy: boolean) {
    const c = this.ctx
    if (!c || !this.volume || !this.noise) return
    const t = c.currentTime,
      grass = surface === '草地',
      stone = surface === '石板路'
    const source = c.createBufferSource(),
      filter = c.createBiquadFilter(),
      gain = c.createGain()
    source.buffer = this.noise
    source.playbackRate.value = 0.9 + Math.random() * 0.2
    filter.type = 'lowpass'
    filter.frequency.value = grass ? 3900 : stone ? 1250 : 640
    gain.gain.setValueAtTime(this.volume * (heavy ? 0.76 : 0.4) * (grass ? 0.42 : 1), t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + (grass ? 0.24 : 0.126))
    source.connect(filter).connect(gain).connect(c.destination)
    source.start(t)
    const bass = c.createOscillator(),
      amp = c.createGain()
    bass.frequency.setValueAtTime(stone ? 115 : 80, t)
    bass.frequency.exponentialRampToValueAtTime(42, t + 0.09)
    amp.gain.setValueAtTime((heavy ? 0.22 : 0.1) * this.volume, t)
    amp.gain.exponentialRampToValueAtTime(0.001, t + 0.104)
    bass.connect(amp).connect(c.destination)
    bass.start(t)
    bass.stop(t + 0.11)
  }
}
