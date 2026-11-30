// A small "?" next to a control in Create: a click opens a short explanation, a click anywhere else (or Esc) closes it.
import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { tr } from '../../i18n/tr'

export function HelpMark({ text, label }: { text: string; label?: string }): React.ReactElement {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const bubble = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!pos) return
    const away = (e: MouseEvent): void => {
      const t = e.target as Node
      if (btn.current?.contains(t) || bubble.current?.contains(t)) return
      setPos(null)
    }
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') setPos(null) }
    const close = (): void => setPos(null)
    window.addEventListener('mousedown', away)
    window.addEventListener('keydown', key)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('mousedown', away)
      window.removeEventListener('keydown', key)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [pos])
  const open = (e: React.MouseEvent): void => {
    e.preventDefault(); e.stopPropagation()
    if (pos) { setPos(null); return }
    const r = btn.current!.getBoundingClientRect()
    const w = 300
    const x = Math.max(8, Math.min(r.left - 8, window.innerWidth - w - 12))
    const below = r.bottom + 8
    const y = below + 160 > window.innerHeight ? Math.max(8, r.top - 8 - 150) : below
    setPos({ x, y })
  }
  return (
    <>
      <button ref={btn} type="button" onClick={open} aria-label={tr('What does this do?')} title={tr('What does this do?')}
        style={{
          width: 15, height: 15, borderRadius: '50%', flexShrink: 0, padding: 0, cursor: 'pointer', lineHeight: '13px', textAlign: 'center',
          fontSize: 9.5, fontWeight: 800, border: '1px solid var(--border-mid)', background: pos ? 'var(--accent-dim)' : 'transparent',
          color: pos ? 'var(--accent-light)' : 'var(--text-muted)'
        }}>?</button>
      {pos && createPortal(
        <div ref={bubble} role="tooltip"
          style={{
            position: 'fixed', left: pos.x, top: pos.y, width: 300, zIndex: 4000, padding: '10px 12px', borderRadius: 8,
            background: 'var(--bg-elevated)', border: '1px solid var(--border-mid)', boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
            fontSize: 12, lineHeight: 1.5, color: 'var(--text-primary)', textTransform: 'none', letterSpacing: 'normal', fontWeight: 400
          }}>
          {label && <div style={{ fontWeight: 700, marginBottom: 4 }}>{label}</div>}
          {text}
        </div>,
        document.body
      )}
    </>
  )
}
