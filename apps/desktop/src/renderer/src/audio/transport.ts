// Small pure helpers of the transport and the ruler (no DOM, so the unit tests can load them).

/** minutes:seconds of a time in seconds: 75 → "1:15" */
export function mmss(sec: number): string {
  const s = Math.max(0, Math.floor(sec + 1e-6))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** What the Stop button does. Default: stop and jump back to the start. "Stay" mode (right-click on Stop):
 *  while playing it stops where it is, and a second press (already stopped) goes back to the start, as in
 *  other DAWs. */
export function stopAction(playing: boolean, stays: boolean): 'pause' | 'start' {
  return stays && playing ? 'pause' : 'start'
}

/** The ruler shows the time next to a bar number when the bars it shows are at least this wide (px) */
export const RULER_TIME_MIN_PX = 74
