// A problem report as a prepared GitHub issue. Nothing is sent by the app: the browser opens the "new issue"
// page with title and text filled in, the user reads it and presses Submit (or closes the tab).
export const ISSUE_URL = 'https://github.com/pierrecinema/ai-music-studio/issues/new'

// The address of a page must stay short for browsers and GitHub: stay far below the usual 8 000 characters.
export const MAX_URL = 7000

// The user name is part of Windows paths (C:\Users\Name\...): it does not belong into a public issue.
export function redactPaths(text: string): string {
  return text
    .replace(/([A-Za-z]:[\\/]+Users[\\/]+)[^\\/"'<>|:*?\r\n]+/gi, '$1<user>')
    .replace(/(\/(?:home|Users)\/)[^/\s"'<>|:*?]+/g, '$1<user>')
}

export function issueUrl(title: string, body: string): string {
  return `${ISSUE_URL}?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`
}

// The report is longer than an address allows: keep the beginning (what happened, system) and the end (the
// latest errors), cut the middle. The full text goes to the clipboard.
export function fitIssueUrl(title: string, body: string, max = MAX_URL): { url: string; cut: boolean } {
  const whole = issueUrl(title, body)
  if (whole.length <= max) return { url: whole, cut: false }
  const note = '\n\n[…cut, the full report is in the clipboard: paste it here with Ctrl+V…]\n\n'
  let lo = 0
  let hi = body.length
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    const head = Math.floor(mid * 0.4)
    const candidate = body.slice(0, head) + note + body.slice(body.length - (mid - head))
    if (issueUrl(title, candidate).length <= max) lo = mid
    else hi = mid - 1
  }
  const head = Math.floor(lo * 0.4)
  return { url: issueUrl(title, body.slice(0, head) + note + body.slice(body.length - (lo - head))), cut: true }
}

export function issueTitle(note: string, kind: 'problem' | 'crash', version: string): string {
  const first = note.trim().split(/\r?\n/)[0]?.slice(0, 80) ?? ''
  if (first) return first
  return kind === 'crash' ? `Crash report (v${version})` : `Problem report (v${version})`
}

// crash.log holds every error of every version, so the report would show weeks old errors of old versions.
// An entry starts with "[2026-11-20T15:35:27.889Z] [main] v0.81.0 ..." and may have stack lines below it.
export function recentCrashEntries(text: string, now: number, days = 7, maxLines = 25): { text: string; hidden: number } {
  const entries: { at: number; lines: string[] }[] = []
  for (const line of text.split(/\r?\n/)) {
    const m = /^\[(\d{4}-\d\d-\d\dT[\d:.]+Z)\]/.exec(line)
    if (m) entries.push({ at: Date.parse(m[1]), lines: [line] })
    else if (line.trim() && entries.length) entries[entries.length - 1].lines.push(line)
  }
  const limit = now - days * 86_400_000
  const recent = entries.filter((e) => e.at >= limit)
  const lines = recent.flatMap((e) => e.lines).slice(-maxLines)
  return { text: lines.join('\n'), hidden: entries.length - recent.length }
}

// the last lines of a log, without empty lines and progress bars, long lines shortened
export function tailLines(text: string, n: number, maxLen = 300): string {
  return text.split(/\r?\n/)
    .flatMap((l) => l.split('\r'))
    .filter((l) => l.trim() && !/it\/s\]|s\/it\]/.test(l))
    .slice(-n)
    .map((l) => (l.length > maxLen ? l.slice(0, maxLen) + '…' : l))
    .join('\n')
}
