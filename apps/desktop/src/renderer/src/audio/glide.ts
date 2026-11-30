// Which note slides from which (acid bass): a note that starts while the note before it still sounds glides from its
// pitch, like the slide of a TB-303. Pure, so the unit tests can check it.
export interface GlideNote { startTime: number; duration: number; pitch: number }

/** for every note that starts while an earlier note still sounds: the pitch of that earlier note */
export function glideSources<T extends GlideNote>(notes: T[]): Map<T, number> {
  const out = new Map<T, number>()
  const sorted = [...notes].sort((a, b) => a.startTime - b.startTime || a.pitch - b.pitch)
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1], n = sorted[i]
    if (prev.startTime < n.startTime - 1e-6 && prev.startTime + prev.duration > n.startTime + 1e-6 && prev.pitch !== n.pitch) out.set(n, prev.pitch)
  }
  return out
}
