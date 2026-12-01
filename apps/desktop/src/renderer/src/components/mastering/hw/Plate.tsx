import React from 'react'
import './hw.css'

/** A rack faceplate: ears with screws, a title and chips (presets, switches) in the header, the controls in the body. */
export function Plate({ title, chips, children, columns }: { title: string; chips?: React.ReactNode; children: React.ReactNode; columns?: string }): React.ReactElement {
  return (
    <div className="hw-plate">
      <div className="hw-ear l"><span className="hw-screw" /><span className="hw-screw" /></div>
      <div className="hw-ear r"><span className="hw-screw" /><span className="hw-screw" /></div>
      <div className="hw-head"><span className="hw-title">{title}</span>{chips}</div>
      <div className="hw-body" style={{ gridTemplateColumns: columns ?? '1fr 330px 1fr' }}>{children}</div>
    </div>
  )
}
