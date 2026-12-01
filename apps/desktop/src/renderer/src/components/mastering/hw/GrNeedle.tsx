import React, { useEffect, useRef } from 'react'
import './hw.css'

// The analog display: a needle that swings with the gain reduction (dB), in a glass window with a glow in the accent colour.
// `read` is called many times a second and gives the reduction now (0 = none).

export function GrNeedle({ read, max = 12, title, width = 330, height = 215 }: { read: () => number; max?: number; title: string; width?: number; height?: number }): React.ReactElement {
  const needle = useRef<SVGLineElement>(null)
  const text = useRef<SVGTextElement>(null)
  const cx = width / 2, cy = height - 46, r = height - 88
  const A_MIN = -50, A_MAX = 50
  useEffect(() => {
    let raf = 0, shown = 0
    const tick = (): void => {
      const v = Math.max(0, Math.min(max, read()))
      shown += (v - shown) * (v > shown ? 0.45 : 0.12)           // quick to fall in, slow to let go, like a real meter
      const a = ((A_MIN + (A_MAX - A_MIN) * (shown / max)) * Math.PI) / 180
      needle.current?.setAttribute('x2', String(cx + (r - 6) * Math.sin(a)))
      needle.current?.setAttribute('y2', String(cy - (r - 6) * Math.cos(a)))
      if (text.current) text.current.textContent = `${shown > 0.05 ? '−' : ''}${shown.toFixed(1)} dB`
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [read, max, cx, cy, r])
  const marks: React.ReactElement[] = []
  const labels = [0, max / 6, (max * 2) / 6, (max * 3) / 6, (max * 4) / 6, (max * 5) / 6, max]
  for (let i = 0; i <= 48; i++) {
    const t = i / 48, a = ((A_MIN + (A_MAX - A_MIN) * t) * Math.PI) / 180, big = i % 8 === 0
    const len = big ? 14 : 7
    marks.push(<line key={i} x1={cx + r * Math.sin(a)} y1={cy - r * Math.cos(a)} x2={cx + (r - len) * Math.sin(a)} y2={cy - (r - len) * Math.cos(a)} stroke={t > 0.8 ? '#ef4444' : '#d1d5db'} strokeWidth={big ? 2 : 1} />)
    if (big) {
      const lx = cx + (r - 28) * Math.sin(a), ly = cy - (r - 28) * Math.cos(a)
      marks.push(<text key={`l${i}`} x={lx} y={ly + 4} fill="#e5e7eb" fontSize={12} textAnchor="middle">{Math.round(labels[i / 8])}</text>)
    }
  }
  return (
    <div className="hw-display" style={{ width, height }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: 'relative', zIndex: 1 }}>
        <text x={cx} y={30} fill="#9ca3af" fontSize={11} textAnchor="middle" letterSpacing={2}>{title.toUpperCase()}</text>
        {marks}
        <line ref={needle} x1={cx} y1={cy + 10} x2={cx} y2={cy - r + 6} style={{ stroke: 'var(--accent)', filter: 'drop-shadow(0 0 3px var(--accent))' }} strokeWidth={3} strokeLinecap="round" />
        <circle cx={cx} cy={cy + 10} r={7} style={{ fill: 'var(--accent)' }} />
        <text ref={text} x={cx} y={height - 12} fill="#e5e7eb" fontSize={14} textAnchor="middle">0.0 dB</text>
      </svg>
    </div>
  )
}
