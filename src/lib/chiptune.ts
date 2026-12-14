// Tiny WebAudio chiptune. Started only from a click, generated in the browser, no files and no network.
const NOTES = [262, 330, 392, 523, 392, 330, 294, 349, 440, 587, 440, 349, 262, 330, 392, 330]
const BASS = [131, 131, 98, 98]

/** Starts a looping square-wave arpeggio and returns a function that stops it. */
export function startChiptune(): () => void {
  const Ctx = globalThis.AudioContext ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctx) throw new Error('No WebAudio')
  const ctx = new Ctx()
  void ctx.resume()
  const master = ctx.createGain()
  master.gain.value = 0.05
  master.connect(ctx.destination)
  let step = 0
  let next = ctx.currentTime + 0.05
  const beat = 0.16
  function tone(freq: number, at: number, len: number, type: OscillatorType) {
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = type
    o.frequency.value = freq
    g.gain.setValueAtTime(0.9, at)
    g.gain.exponentialRampToValueAtTime(0.001, at + len)
    o.connect(g); g.connect(master)
    o.start(at); o.stop(at + len + 0.02)
  }
  const timer = setInterval(() => {
    while (next < ctx.currentTime + 0.4) {
      tone(NOTES[step % NOTES.length], next, beat * 0.9, 'square')
      if (step % 4 === 0) tone(BASS[(step / 4) % BASS.length], next, beat * 3.6, 'triangle')
      step++
      next += beat
    }
  }, 100)
  return () => { clearInterval(timer); void ctx.close() }
}
