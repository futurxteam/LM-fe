import React, { useState } from 'react'
import { Info } from 'lucide-react'

/**
 * Compact hover info icon showing calculation / metric definition cleanly on hover
 * without cluttering card or column titles.
 */
export default function InfoHint({ text, size = 13, color = '#94a3b8', align = 'center' }) {
  const [open, setOpen] = useState(false)
  if (!text) return null

  const posStyle =
    align === 'right'
      ? { right: 0, left: 'auto', transform: 'none' }
      : align === 'left'
        ? { left: 0, right: 'auto', transform: 'none' }
        : { left: '50%', transform: 'translateX(-50%)' }

  return (
    <span
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onClick={e => {
        e.stopPropagation()
        setOpen(prev => !prev)
      }}
      tabIndex={0}
      aria-label={text}
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        marginLeft: 5,
        cursor: 'help',
        verticalAlign: 'middle',
        color: open ? '#1b2b6b' : color,
        outline: 'none',
      }}
    >
      <Info size={size} />
      {open && (
        <span
          role="tooltip"
          style={{
            position: 'absolute',
            bottom: 'calc(100% + 7px)',
            ...posStyle,
            zIndex: 9999,
            background: '#0f172a',
            color: '#f8fafc',
            padding: '6px 10px',
            borderRadius: 7,
            fontSize: 11,
            fontWeight: 500,
            lineHeight: 1.4,
            whiteSpace: 'normal',
            width: 'max-content',
            maxWidth: 240,
            textAlign: 'left',
            textTransform: 'none',
            letterSpacing: 0,
            boxShadow: '0 8px 20px rgba(15, 23, 42, 0.25)',
            pointerEvents: 'none',
          }}
        >
          {text}
        </span>
      )}
    </span>
  )
}
