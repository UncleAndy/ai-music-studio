// The magnitude (dB) of the biquad filters the mastering EQ uses, worked out from the standard "Audio EQ Cookbook" formulas
// (the same ones Web Audio uses). No audio context is needed, so the EQ curve can be drawn, tested and used by the assistant anywhere.

export type BiquadKind = 'peaking' | 'lowshelf' | 'highshelf' | 'highpass' | 'lowpass'

function coeffs(kind: BiquadKind, f0: number, q: number, gainDb: number, sr: number): [number, number, number, number, number, number] {
  const w0 = (2 * Math.PI * Math.min(f0, sr / 2 - 1)) / sr
  const cos = Math.cos(w0), sin = Math.sin(w0)
  const A = Math.pow(10, gainDb / 40)
  const Q = Math.max(0.05, q)
  const alpha = sin / (2 * Q)
  switch (kind) {
    case 'peaking': return [1 + alpha * A, -2 * cos, 1 - alpha * A, 1 + alpha / A, -2 * cos, 1 - alpha / A]
    case 'lowshelf': {
      const s = 2 * Math.sqrt(A) * (sin / 2) * Math.SQRT2                    // shelf slope 1
      return [A * ((A + 1) - (A - 1) * cos + s), 2 * A * ((A - 1) - (A + 1) * cos), A * ((A + 1) - (A - 1) * cos - s),
        (A + 1) + (A - 1) * cos + s, -2 * ((A - 1) + (A + 1) * cos), (A + 1) + (A - 1) * cos - s]
    }
    case 'highshelf': {
      const s = 2 * Math.sqrt(A) * (sin / 2) * Math.SQRT2
      return [A * ((A + 1) + (A - 1) * cos + s), -2 * A * ((A - 1) + (A + 1) * cos), A * ((A + 1) + (A - 1) * cos - s),
        (A + 1) - (A - 1) * cos + s, 2 * ((A - 1) - (A + 1) * cos), (A + 1) - (A - 1) * cos - s]
    }
    case 'highpass': return [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2, 1 + alpha, -2 * cos, 1 - alpha]
    case 'lowpass': return [(1 - cos) / 2, 1 - cos, (1 - cos) / 2, 1 + alpha, -2 * cos, 1 - alpha]
  }
}

/** gain of one filter at the frequencies `freqs` (dB) */
export function biquadDb(kind: BiquadKind, f0: number, q: number, gainDb: number, freqs: ArrayLike<number>, sr = 48000): number[] {
  const [b0, b1, b2, a0, a1, a2] = coeffs(kind, f0, q, gainDb, sr)
  const out: number[] = []
  for (let i = 0; i < freqs.length; i++) {
    const w = (2 * Math.PI * Math.min(freqs[i], sr / 2 - 1)) / sr
    const c1 = Math.cos(w), c2 = Math.cos(2 * w)
    const num = b0 * b0 + b1 * b1 + b2 * b2 + 2 * (b0 * b1 + b1 * b2) * c1 + 2 * b0 * b2 * c2
    const den = a0 * a0 + a1 * a1 + a2 * a2 + 2 * (a0 * a1 + a1 * a2) * c1 + 2 * a0 * a2 * c2
    out.push(10 * Math.log10(Math.max(1e-12, num) / Math.max(1e-12, den)))
  }
  return out
}
