/** Small wooden and metal sounds, made in the browser. Off until the visitor turns them on. */
let audio: AudioContext | null = null
export function soundOn(on: boolean) {
  if (on) {
    audio ??= new AudioContext()
    void audio.resume()
  } else void audio?.suspend()
}
function ding(freq: number, seconds: number, volume: number, type: OscillatorType = "sine") {
  if (!audio || audio.state !== "running") return
  const t = audio.currentTime
  const o = audio.createOscillator()
  const g = audio.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(volume, t + 0.004)
  g.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
  o.connect(g).connect(audio.destination)
  o.start(t)
  o.stop(t + seconds)
}
function noise(seconds: number, freq: number, volume: number) {
  if (!audio || audio.state !== "running") return
  const t = audio.currentTime
  const n = Math.floor(audio.sampleRate * seconds)
  const buffer = audio.createBuffer(1, n, audio.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / n)
  const s = audio.createBufferSource()
  s.buffer = buffer
  const f = audio.createBiquadFilter()
  f.type = "bandpass"
  f.frequency.value = freq
  f.Q.value = 2.5
  const g = audio.createGain()
  g.gain.value = volume
  s.connect(f).connect(g).connect(audio.destination)
  s.start(t)
}
export function sound(kind: "roll" | "click" | "bell" | "pin", power: number) {
  if (kind === "bell") [1318, 2640, 3951].forEach((f, i) => ding(f, 1.5 - i * 0.35, (0.12 * power) / (i + 1)))
  else if (kind === "pin") ding(520 + power * 420, 0.14, 0.07, "triangle")
  else if (kind === "click") {
    ding(240, 0.09, 0.14 * power, "triangle")
    noise(0.04, 1900, 0.25 * power)
  } else noise(Math.min(power, 1.6), 480, 0.1)
}
