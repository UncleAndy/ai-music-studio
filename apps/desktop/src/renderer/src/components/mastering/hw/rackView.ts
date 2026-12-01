import React from 'react'

// "Before" (the original) shows every control at its starting value, read-only; "After" shows the settings and
// marks each control that was moved (name in the accent colour, dot)
export const RackView = React.createContext<'before' | 'after'>('after')
