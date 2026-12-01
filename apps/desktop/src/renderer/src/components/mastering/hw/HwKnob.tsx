import React, { useContext, useId, useRef } from 'react'
import { RackView } from './rackView'
import { tr } from '../../../i18n/tr'
import './hw.css'

// A big backlit knob for the mastering modules: a silver cap, a scale, a glowing ring that shows the value.
// Drag up / down (Shift: fine), mouse wheel, arrow keys; double-click: back to the starting value.
// "Before" shows the starting value, read-only; a knob that was moved is marked in "After".

const A0 = -135, A1 = 135

export function HwKnob({ name, value: setValue, min, max, step, unit, onChange, log, refv, hint, title, size, small, lo, hi, show, color }: {
  name: string; value: number; min: number; max: number; step: number; unit?: string
  onChange: (v: number) => void; log?: boolean; refv?: number; hint?: string; title?: string
  size?: number; small?: boolean; lo?: string; hi?: string                  // size in px (default 112, 84 for small)
  show?: (v: number) => string                      // how the value is written (default: the number with the step's decimals)
  color?: string                                    // the glow (default: the app's accent colour)
}): React.ReactElement {
  const view = useContext(RackView)
  const before = view === 'before' && refv !== undefined
  const value = before ? refv! : setValue
  const changed = !before && refv !== undefined && Math.abs(setValue - refv) > 1e-6
  const id = useId().replace(/:/g, '')
  const toPos = (v: number): number => Math.max(0, Math.min(1, log ? Math.log(v / min) / Math.log(max / min) : (v - min) / (max - min)))
  const fromPos = (p: number): number => { p = Math.max(0, Math.min(1, p)); return log ? min * Math.pow(max / min, p) : min + p * (max - min) }
  const put = (p: number): void => { const v = fromPos(p); onChange(log ? (v >= 100 ? Math.round(v) : Math.round(v * 10) / 10) : Math.round(v / step) * step) }
  const pos = toPos(value)
  const ang = A0 + pos * (A1 - A0)
  const drag = useRef<{ y: number; p: number } | null>(null)
  const s = size ?? (small ? 84 : 112)
  const c = s / 2, r = s / 2 - 8
  const pt = (a: number, rr: number): [number, number] => [c + rr * Math.sin((a * Math.PI) / 180), c - rr * Math.cos((a * Math.PI) / 180)]
  const ra = r - 11, kr = r - 20
  const [sx, sy] = pt(A0, ra), [ex, ey] = pt(ang, ra), [fx, fy] = pt(A1, ra)
  const large = (A1 - A0) * pos > 180 ? 1 : 0
  const [px1, py1] = pt(ang, kr - 4), [px2, py2] = pt(ang, kr - 16)
  const ticks = Array.from({ length: 13 }, (_, i) => { const a = A0 + (i * (A1 - A0)) / 12; const big = i % 2 === 0; const [x1, y1] = pt(a, r); const [x2, y2] = pt(a, r - (big ? 7 : 4)); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#9ca3af" strokeWidth={big ? 1.4 : 1} /> })
  const text = show ? show(value) : value >= 1000 && log ? `${(value / 1000).toFixed(1)}k` : value.toFixed(step < 0.1 ? 2 : step < 1 ? 1 : 0)
  const col = color ?? 'var(--accent)'
  const glow: React.CSSProperties = { filter: `drop-shadow(0 0 3px ${col})` }
  return (
    <div className={`hw-knob${small ? ' sm' : ''}${changed ? ' changed' : ''}`} title={title} tabIndex={before ? -1 : 0} style={{ opacity: before ? 0.7 : 1 }}
      onKeyDown={(e) => {
        if (before) return
        const d = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -1 : 0
        if (d) { e.preventDefault(); put(pos + d * (e.shiftKey ? 0.002 : 0.01)) }
      }}>
      <svg width={s} height={s} viewBox={`0 0 ${s} ${s}`} style={{ cursor: before ? 'default' : 'ns-resize', touchAction: 'none', overflow: 'visible' }}
        onPointerDown={(e) => { if (before || e.button !== 0) return; e.preventDefault(); (e.currentTarget as Element).setPointerCapture(e.pointerId); drag.current = { y: e.clientY, p: pos } }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d) return
          const np = d.p + (d.y - e.clientY) / (e.shiftKey ? 1000 : 200)
          if (e.shiftKey) drag.current = { y: e.clientY, p: np }
          put(np)
        }}
        onPointerUp={() => { drag.current = null }}
        onWheel={(e) => { if (!before) put(pos + (e.deltaY < 0 ? 1 : -1) * (e.shiftKey ? 0.002 : 0.01)) }}
        onDoubleClick={() => { if (!before && refv !== undefined) onChange(refv) }}>
        <defs>
          <radialGradient id={`h${id}`}><stop offset=".5" style={{ stopColor: col, stopOpacity: before ? 0 : 0.34 }} /><stop offset="1" style={{ stopColor: col, stopOpacity: 0 }} /></radialGradient>
          <radialGradient id={`m${id}`} cx="35%" cy="30%"><stop offset="0" stopColor="#ffffff" /><stop offset=".55" stopColor="#d7dae0" /><stop offset="1" stopColor="#8d929c" /></radialGradient>
        </defs>
        <circle cx={c} cy={c} r={s / 2 + 6} fill={`url(#h${id})`} />
        {ticks}
        <path d={`M${sx},${sy} A${ra},${ra} 0 1 1 ${fx},${fy}`} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth={4} strokeLinecap="round" />
        {pos > 0.002 && <path d={`M${sx},${sy} A${ra},${ra} 0 ${large} 1 ${ex},${ey}`} fill="none" style={{ stroke: before ? '#8b8f99' : col, ...(before ? {} : glow) }} strokeWidth={4} strokeLinecap="round" />}
        <circle cx={c} cy={c + 2} r={kr + 3} fill="#000" opacity={0.45} />
        <circle cx={c} cy={c} r={kr} fill={`url(#m${id})`} stroke="#555" strokeWidth={1} />
        <circle cx={c} cy={c} r={Math.max(1, kr - 9)} fill="none" stroke="rgba(0,0,0,.18)" />
        <line x1={px1} y1={py1} x2={px2} y2={py2} strokeWidth={4} strokeLinecap="round" style={{ stroke: before ? '#6b7280' : col, ...(before ? {} : glow) }} />
        <circle cx={px1} cy={py1} r={2.8} fill="#fff6d6" style={before ? undefined : glow} />
        <text x={pt(A0, r + 3)[0] - 2} y={pt(A0, r + 3)[1] + 12} fill="#9ca3af" fontSize={9.5} textAnchor="middle">{lo ?? ''}</text>
        <text x={pt(A1, r + 3)[0] + 2} y={pt(A1, r + 3)[1] + 12} fill="#9ca3af" fontSize={9.5} textAnchor="middle">{hi ?? ''}</text>
      </svg>
      <div className="hw-val">{text}{unit ? <small>{unit}</small> : null}</div>
      <div className="hw-name">{name.toUpperCase()}{changed ? ' •' : ''}{hint ? <span className="hw-q" title={hint}>?</span> : null}</div>
      {hint && !small && <div className="hw-hint">{tr(hint)}</div>}
    </div>
  )
}
