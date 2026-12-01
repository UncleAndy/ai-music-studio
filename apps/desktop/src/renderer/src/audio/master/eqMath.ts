import { biquadDb } from './biquadMag'
import type { EqParams, GeqParams } from './chain'
import { GEQ_FREQS } from './chain'

/** The curve (dB) of the old 7-filter equalizer at the given frequencies. */
export function eqCurveDb(p: EqParams, freqs: ArrayLike<number>, sr = 48000): number[] {
  const total = new Array<number>(freqs.length).fill(0)
  const add = (kind: Parameters<typeof biquadDb>[0], f: number, q: number, g: number): void => {
    const r = biquadDb(kind, f, q, g, freqs, sr)
    for (let i = 0; i < total.length; i++) total[i] += r[i]
  }
  if (p.lowCut > 0) add('highpass', p.lowCut, 0.7071, 0)
  add('lowshelf', p.lowF, 0.7071, p.lowG)
  add('peaking', p.p1F, p.p1Q, p.p1G); add('peaking', p.p2F, p.p2Q, p.p2G); add('peaking', p.p3F, p.p3Q, p.p3G)
  add('highshelf', p.highF, 0.7071, p.highG)
  if (p.highCut > 0) add('lowpass', Math.min(p.highCut, sr / 2 - 1), 0.7071, 0)
  return total
}

/** The curve (dB) of the 12-band equalizer: twelve bell filters in a row. */
export function geqCurveDb(p: GeqParams, freqs: ArrayLike<number>, sr = 48000): number[] {
  const total = new Array<number>(freqs.length).fill(0)
  GEQ_FREQS.forEach((f, i) => {
    if (Math.abs(p.g[i] ?? 0) < 1e-6) return
    const r = biquadDb('peaking', f, p.q, p.g[i], freqs, sr)
    for (let k = 0; k < total.length; k++) total[k] += r[k]
  })
  return total
}

/** The 12 fader values that give a curve (dB at the band frequencies) as closely as the bells allow: a few rounds of
 *  correcting each fader by what is still missing at its frequency (the neighbouring bells overlap). */
export function fitGeq(targetDb: (f: number) => number, q: number, range = 12): number[] {
  const want = GEQ_FREQS.map((f) => targetDb(f))
  let g = want.slice()
  for (let round = 0; round < 8; round++) {
    const cur = geqCurveDb({ g, q, outDb: 0 }, GEQ_FREQS)
    g = g.map((v, i) => Math.max(-range, Math.min(range, v + (want[i] - cur[i]) * 0.8)))
  }
  return g.map((v) => Math.round(v * 10) / 10)
}
