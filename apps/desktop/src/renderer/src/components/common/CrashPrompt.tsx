import React, { useEffect, useState } from 'react'
import { prepareIssue } from './Feedback'
import { tr, trf } from '../../i18n/tr'

type Crash = { kind: 'closed' | 'page'; version: string; when: string; detail?: string }

// After a crash the next start offers to prepare a report. The user decides: the app sends nothing by itself, the
// browser opens a prepared GitHub issue that the user reads and submits (or not).
export function CrashPrompt(): React.ReactElement | null {
  const [crash, setCrash] = useState<Crash | null>(null)
  const [never, setNever] = useState(false)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    void window.api?.feedback?.crashStatus?.().then((c) => { if (c) setCrash(c) }).catch(() => undefined)
  }, [])

  if (!crash) return null
  const close = (): void => { void window.api.feedback.crashDismiss(never); setCrash(null) }
  const send = async (): Promise<void> => {
    setBusy(true)
    try {
      const what = crash.kind === 'page'
        ? `The window stopped working (${crash.detail ?? 'unknown'}), v${crash.version}.`
        : `The app closed unexpectedly (v${crash.version}, started ${crash.when}).`
      await prepareIssue(`${what}\n\nWhat I did before: `, 'crash')
      void window.api.feedback.crashDismiss(never)
      setDone(true)
    } finally { setBusy(false) }
  }
  return (
    <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 9800, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{ width: 'min(480px, 100%)', background: 'var(--bg-elevated)', border: '1px solid var(--border-mid)', borderRadius: 12, padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}
        onKeyDown={(e) => { if (e.key === 'Escape') close() }}>
        <span style={{ fontSize: 15, fontWeight: 700 }}>
          {crash.kind === 'page' ? tr('The window stopped working') : tr('The app closed unexpectedly last time')}
        </span>
        {done ? (
          <span style={{ fontSize: 12, color: 'var(--green)', lineHeight: 1.6 }}>
            {tr('GitHub is open in your browser. Read the text, add what you did before, and press Submit. The full report is also in the clipboard (Ctrl+V) if the text there is cut. Thank you!')}
          </span>
        ) : (
          <span style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            {trf('Sorry about that (version {v}). Your project was backed up automatically. Do you want to report it? The browser opens a prepared GitHub issue with your system details, the engine status and the last error lines. You read it and decide whether to press Submit: nothing is sent by the app itself. Your Windows user name is removed from file paths.', { v: crash.version })}
          </span>
        )}
        {!done && (
          <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 11, color: 'var(--text-muted)', cursor: 'pointer' }}>
            <input type="checkbox" checked={never} onChange={(e) => setNever(e.target.checked)} />
            {tr("Don't ask again")}
          </label>
        )}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          {done
            ? <button className="btn btn-primary" autoFocus onClick={close}>{tr('Close')}</button>
            : (<>
                <button className="btn btn-ghost" disabled={busy} onClick={close}>{tr('Not now')}</button>
                <button className="btn btn-primary" autoFocus disabled={busy} onClick={() => void send()}>{busy ? tr('Preparing…') : tr('Prepare report')}</button>
              </>)}
        </div>
      </div>
    </div>
  )
}
