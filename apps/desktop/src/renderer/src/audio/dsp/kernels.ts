// The heavy sample loops of the audio work, kept pure and free of imports so that both the interface thread and
// the worker (audio/dsp/worker.ts) run exactly the same code.
//
// Why this file exists: a loop over a five minute song is millions of samples per channel. On the interface
// thread that is a freeze of the whole window - the picture stops, the sound keeps playing (it runs in another
// process) and the processor looks idle, because the thread is busy, not the machine. The loops live here and
// are handed to the worker when the buffers are big (audio/dsp/offload.ts); below the threshold they run inline,
// where the round trip would cost more than the loop itself.

/** one track into the mix, with the fader gain and the pan gains the assistant computed (mixAssist) */
export function mixInto(L: Float32Array, R: Float32Array, l: Float32Array, r: Float32Array, gl: number, gr: number): void {
  for (let i = 0; i < l.length; i++) { L[i] += l[i] * gl * Math.SQRT2; R[i] += r[i] * gr * Math.SQRT2 }
}

/** one rendered part into the instrument preview (Stage) */
export function sumInto(out: Float32Array, data: Float32Array, gain: number): void {
  for (let i = 0; i < data.length; i++) out[i] += data[i] * gain
}


/** sums every part into one stereo mix the way the faders and the pans do it: one call, one round trip.
 *  The parts are copied in (they are AudioBuffer memory and must not be transferred), the result is fresh. */
export function mixTracks(parts: Array<{ l: Float32Array; r: Float32Array; gl: number; gr: number }>, len: number): [Float32Array, Float32Array] {
  const L = new Float32Array(len), R = new Float32Array(len)
  for (const { l, r, gl, gr } of parts) {
    const n = Math.min(len, l.length)
    for (let i = 0; i < n; i++) { L[i] += l[i] * gl * Math.SQRT2; R[i] += r[i] * gr * Math.SQRT2 }
  }
  return [L, R]
}

/** sums rendered parts over one channel (the instrument preview); the result is fresh, the inputs are not touched */
export function sumParts(parts: Float32Array[], len: number, gain: number): Float32Array {
  const out = new Float32Array(len)
  for (const d of parts) { const n = Math.min(len, d.length); for (let i = 0; i < n; i++) out[i] += d[i] * gain }
  return out
}

/** the share (0..1) of the energy below `f` Hz (a second-order low-pass) — unchanged, moved from mixAssist */
export function lowShare(x: Float32Array, sr: number, f = 140): number {
  const w0 = (2 * Math.PI * f) / sr, cos = Math.cos(w0), alpha = Math.sin(w0) / (2 * 0.707)
  const a0 = 1 + alpha
  const b0 = (1 - cos) / 2 / a0, b1 = (1 - cos) / a0, b2 = b0, a1 = (-2 * cos) / a0, a2 = (1 - alpha) / a0
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, eAll = 0, eLow = 0
  for (let i = 0; i < x.length; i++) {
    const v = x[i]
    const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
    x2 = x1; x1 = v; y2 = y1; y1 = y
    eAll += v * v; eLow += y * y
  }
  return eAll > 0 ? Math.min(1, eLow / eAll) : 0
}

/** the largest sample of a channel (engine / mastering peak scan) */
export function peakScan(x: Float32Array): number {
  let m = 0
  for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > m) m = v }
  return m
}

/** multiplies a range of a channel by a gain (mastering) */
export function applyGain(x: Float32Array, g: number, a = 0, b = x.length): void {
  for (let i = a; i < b; i++) x[i] *= g
}

/** removes the direct current offset of a channel (mastering 'dc') */
export function dcRemove(x: Float32Array): void {
  let m = 0
  for (let i = 0; i < x.length; i++) m += x[i]
  m /= Math.max(1, x.length)
  for (let i = 0; i < x.length; i++) x[i] -= m
}
