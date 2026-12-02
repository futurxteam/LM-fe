import React, { useState, useEffect } from 'react'
import { Clock, Moon, Sun, Save, RefreshCw } from 'lucide-react'
import { api } from '../api'

export default function TeamShiftsPanel({ showToast, compact = false }) {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState(null)

  const loadShifts = async () => {
    setLoading(true)
    try {
      const res = await api.getTeamShifts()
      if (res?.success) {
        setUsers(res.users || [])
      }
    } catch (err) {
      showToast?.(err.message || 'Failed to load shift schedules', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadShifts()
  }, [])

  const updateLocal = (id, field, value) => {
    setUsers(prev =>
      prev.map(u =>
        u.id === id
          ? {
              ...u,
              shiftSchedule: {
                ...(u.shiftSchedule || {}),
                [field]: value,
              },
            }
          : u
      )
    )
  }

  const handleSave = async u => {
    setSavingId(u.id)
    try {
      const res = await api.updateUserShiftSchedule(u.id, u.shiftSchedule)
      if (res?.success) {
        showToast?.(`Shift schedule saved for ${u.name}`)
      }
    } catch (err) {
      showToast?.(err.message || 'Failed to save shift schedule', 'error')
    } finally {
      setSavingId(null)
    }
  }

  return (
    <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
      <div
        style={{
          padding: compact ? '12px 16px' : '16px 20px',
          borderBottom: '1px solid #e2e8f0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
          background: '#f8fafc',
        }}
      >
        <div>
          <div style={{ fontWeight: 800, fontSize: 15, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Clock size={17} color="#0284c7" /> Round-Robin Shift &amp; Overtime Schedule (IST)
          </div>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
            Set custom Normal Shift hours and optional Overtime hours per counselor. If a lead arrives after normal hours and no advisor has Overtime enabled, it routes to the System Pool and alerts Admin via Telegram.
          </div>
        </div>
        <button
          type="button"
          onClick={loadShifts}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '7px 12px',
            borderRadius: 8,
            border: '1px solid #cbd5e1',
            background: '#fff',
            color: '#334155',
            fontWeight: 600,
            fontSize: 12,
            cursor: 'pointer',
          }}
        >
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {loading ? (
        <div style={{ padding: 28, textAlign: 'center', color: '#64748b', fontSize: 13 }}>Loading shift schedules...</div>
      ) : users.length === 0 ? (
        <div style={{ padding: 28, textAlign: 'center', color: '#64748b', fontSize: 13 }}>No active counselors found.</div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                <th style={{ padding: '10px 14px' }}>Sales Advisor</th>
                <th style={{ padding: '10px 14px' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Sun size={13} color="#d97706" /> Normal Shift (IST)
                  </span>
                </th>
                <th style={{ padding: '10px 14px' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Moon size={13} color="#6366f1" /> Overtime Enabled
                  </span>
                </th>
                <th style={{ padding: '10px 14px' }}>Overtime Window (IST)</th>
                <th style={{ padding: '10px 14px', textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {users.map(u => {
                const s = u.shiftSchedule || {}
                return (
                  <tr key={u.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '10px 14px' }}>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{u.name}</div>
                      <div style={{ fontSize: 11, color: '#64748b' }}>
                        {u.title} {u.receiveLeads === false ? '• Manage Only' : ''}
                      </div>
                    </td>
                    <td style={{ padding: '10px 14px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <input
                          type="time"
                          value={s.normalStart || '09:00'}
                          onChange={e => updateLocal(u.id, 'normalStart', e.target.value)}
                          style={{ padding: '5px 8px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12 }}
                        />
                        <span style={{ color: '#64748b', fontSize: 12 }}>to</span>
                        <input
                          type="time"
                          value={s.normalEnd || '17:00'}
                          onChange={e => updateLocal(u.id, 'normalEnd', e.target.value)}
                          style={{ padding: '5px 8px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12 }}
                        />
                      </div>
                    </td>
                    <td style={{ padding: '10px 14px' }}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontWeight: 600 }}>
                        <input
                          type="checkbox"
                          checked={Boolean(s.overtimeEnabled)}
                          onChange={e => updateLocal(u.id, 'overtimeEnabled', e.target.checked)}
                        />
                        <span style={{ color: s.overtimeEnabled ? '#4f46e5' : '#64748b', fontSize: 12 }}>
                          {s.overtimeEnabled ? 'Active' : 'Off'}
                        </span>
                      </label>
                    </td>
                    <td style={{ padding: '10px 14px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, opacity: s.overtimeEnabled ? 1 : 0.45 }}>
                        <input
                          type="time"
                          disabled={!s.overtimeEnabled}
                          value={s.overtimeStart || '17:00'}
                          onChange={e => updateLocal(u.id, 'overtimeStart', e.target.value)}
                          style={{ padding: '5px 8px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12 }}
                        />
                        <span style={{ color: '#64748b', fontSize: 12 }}>to</span>
                        <input
                          type="time"
                          disabled={!s.overtimeEnabled}
                          value={s.overtimeEnd || '20:00'}
                          onChange={e => updateLocal(u.id, 'overtimeEnd', e.target.value)}
                          style={{ padding: '5px 8px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12 }}
                        />
                      </div>
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'right' }}>
                      <button
                        type="button"
                        disabled={savingId === u.id}
                        onClick={() => handleSave(u)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          padding: '6px 12px',
                          borderRadius: 6,
                          border: 'none',
                          background: '#0284c7',
                          color: '#fff',
                          fontWeight: 700,
                          fontSize: 12,
                          cursor: 'pointer',
                        }}
                      >
                        <Save size={12} /> {savingId === u.id ? 'Saving...' : 'Save'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

