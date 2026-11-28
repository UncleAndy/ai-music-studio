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
