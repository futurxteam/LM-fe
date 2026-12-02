import React, { useState, useEffect } from 'react'
import { Clock, Plus, Trash2, Save, RefreshCw, X } from 'lucide-react'
import { api } from '../api'

function isOvernightWindow(start, end) {
  if (!start || !end) return false
  return start > end
}

function getNextDefaultInterval(existingCount) {
  if (existingCount === 0) return { start: '09:00', end: '17:00' }
  if (existingCount === 1) return { start: '20:00', end: '01:00' }
  if (existingCount === 2) return { start: '07:00', end: '08:00' }
  return { start: '09:00', end: '17:00' }
}

export default function TeamShiftsPanel({
  isOpen = false,
  onClose,
  showToast,
  onStatusChange,
}) {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(false)
  const [savingId, setSavingId] = useState(null)
  const [dirtyIds, setDirtyIds] = useState({})

  const loadShifts = async () => {
    setLoading(true)
    try {
      const res = await api.getTeamShifts()
      if (res?.success) {
        const normalized = (res.users || []).map(u => ({
          ...u,
          shiftEnabled: Boolean(u.shiftSchedule?.shiftEnabled),
          timeSets: Array.isArray(u.shiftSchedule?.timeSets) ? u.shiftSchedule.timeSets : [],
        }))
        setUsers(normalized)
        onStatusChange?.(normalized.some(u => u.shiftEnabled))
        setDirtyIds({})
      }
    } catch (err) {
      showToast?.(err.message || 'Failed to load shift time sets', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (isOpen) {
      loadShifts()
    }
  }, [isOpen])

  if (!isOpen) return null

  const updateAdvisorTimeSets = (userId, updater) => {
    setUsers(prev =>
      prev.map(u => {
        if (u.id !== userId) return u
        const nextSets = updater(Array.isArray(u.timeSets) ? u.timeSets : [])
        return { ...u, timeSets: nextSets }
      })
    )
    setDirtyIds(prev => ({ ...prev, [userId]: true }))
  }

  const handleToggleAdvisorShift = (userId, nextEnabled) => {
    setUsers(prev =>
      prev.map(u => (u.id === userId ? { ...u, shiftEnabled: Boolean(nextEnabled) } : u))
    )
    setDirtyIds(prev => ({ ...prev, [userId]: true }))
  }

  const handleAddTimeSet = userId => {
    updateAdvisorTimeSets(userId, list => {
      const defaults = getNextDefaultInterval(list.length)
      return [
        ...list,
        {
          id: `ts_${Date.now()}_${list.length + 1}`,
          label: `Timeset ${list.length + 1}`,
          start: defaults.start,
          end: defaults.end,
          enabled: true,
        },
      ]
    })
  }

  const handleFieldChange = (userId, idx, field, value) => {
    updateAdvisorTimeSets(userId, list =>
      list.map((ts, i) => (i === idx ? { ...ts, [field]: value } : ts))
    )
  }

  const handleRemoveTimeSet = (userId, idx) => {
    updateAdvisorTimeSets(userId, list => list.filter((_, i) => i !== idx))
  }

  const handleSaveAdvisor = async u => {
    setSavingId(u.id)
    try {
      const res = await api.updateUserShiftSchedule(u.id, {
        shiftEnabled: Boolean(u.shiftEnabled),
        timeSets: u.timeSets || [],
      })
      if (res?.success) {
        const savedSets = res.user?.shiftSchedule?.timeSets || u.timeSets || []
        const savedShiftEnabled = Boolean(res.user?.shiftSchedule?.shiftEnabled)
        setUsers(prev => {
          const updated = prev.map(item =>
            item.id === u.id
              ? { ...item, shiftEnabled: savedShiftEnabled, timeSets: savedSets }
              : item
          )
          onStatusChange?.(updated.some(item => item.shiftEnabled))
          return updated
        })
        setDirtyIds(prev => {
          const next = { ...prev }
          delete next[u.id]
          return next
        })
        showToast?.(`Shift settings saved for ${u.name}`)
      }
    } catch (err) {
      showToast?.(err.message || 'Failed to save active time sets', 'error')
    } finally {
      setSavingId(null)
    }
  }

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1200,
        background: 'rgba(15, 23, 42, 0.55)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 940,
          maxHeight: '88vh',
          background: '#ffffff',
          borderRadius: 14,
          border: '1px solid #e2e8f0',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.25)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Modal Header */}
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid #e2e8f0',
            background: '#f8fafc',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div>
            <div style={{ fontWeight: 800, fontSize: 16, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Clock size={18} color="#0284c7" />
              <span>Round-Robin Shift &amp; Active Time Sets (IST)</span>
            </div>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
              Shift is disabled (24/7) by default for each advisor. Enable Shift on an advisor to restrict their round-robin allocation to custom Time Sets; shift-disabled advisors remain eligible 24/7 alongside active shift advisors.
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              onClick={loadShifts}
              disabled={loading}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 11px',
                borderRadius: 8,
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#334155',
                fontWeight: 600,
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              <RefreshCw size={13} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 32,
                height: 32,
                borderRadius: 8,
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#475569',
                cursor: 'pointer',
              }}
              title="Close"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Modal Body: Per-Advisor Manual Shift & Time Sets */}
        <div style={{ padding: '16px 20px', overflowY: 'auto', flex: 1 }}>
          {loading ? (
            <div style={{ padding: 36, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
              Loading advisor time sets...
            </div>
          ) : users.length === 0 ? (
            <div style={{ padding: 36, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
              No active counselors found.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {users.map(u => {
                const sets = Array.isArray(u.timeSets) ? u.timeSets : []
                const isDirty = Boolean(dirtyIds[u.id])
                return (
                  <div
                    key={u.id}
                    style={{
                      border: isDirty ? '1.5px solid #0284c7' : '1px solid #e2e8f0',
                      borderRadius: 10,
                      background: '#ffffff',
                      overflow: 'hidden',
                    }}
                  >
                    {/* Advisor Header Row */}
                    <div
                      style={{
                        padding: '10px 14px',
                        background: '#f8fafc',
                        borderBottom: u.shiftEnabled ? '1px solid #e2e8f0' : 'none',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 8,
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 800, fontSize: 13, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span>{u.name}</span>
                          {u.receiveLeads === false && (
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 700,
                                padding: '2px 7px',
                                borderRadius: 99,
                                background: '#e2e8f0',
                                color: '#475569',
                              }}
                            >
                              Manage Only
                            </span>
                          )}
                          {isDirty && (
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 700,
                                padding: '2px 7px',
                                borderRadius: 99,
                                background: '#dbeafe',
                                color: '#1d4ed8',
                              }}
                            >
                              Unsaved Changes
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>
                          {u.title} •{' '}
                          {u.shiftEnabled
                            ? `${sets.filter(s => s.enabled !== false).length} active time set${sets.filter(s => s.enabled !== false).length === 1 ? '' : 's'}`
                            : 'Shift Disabled — Eligible 24/7 in Round-Robin'}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <label
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '4px 10px',
                            borderRadius: 99,
                            border: `1px solid ${u.shiftEnabled ? '#10b981' : '#cbd5e1'}`,
                            background: u.shiftEnabled ? '#ecfdf5' : '#ffffff',
                            color: u.shiftEnabled ? '#047857' : '#475569',
                            fontWeight: 700,
                            fontSize: 11,
                            cursor: 'pointer',
                          }}
                          title="When Off, this advisor receives round-robin leads 24/7 alongside active shift advisors. When On, only during their enabled Time Sets."
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(u.shiftEnabled)}
                            onChange={e => handleToggleAdvisorShift(u.id, e.target.checked)}
                            style={{ accentColor: '#059669' }}
                          />
                          <span>{u.shiftEnabled ? 'Shift On' : 'Shift Off (24/7)'}</span>
                        </label>
                        {u.shiftEnabled && (
                          <button
                            type="button"
                            onClick={() => handleAddTimeSet(u.id)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              padding: '5px 10px',
                              borderRadius: 6,
                              border: '1px solid #bfdbfe',
                              background: '#eff6ff',
                              color: '#1d4ed8',
                              fontWeight: 700,
                              fontSize: 11,
                              cursor: 'pointer',
                            }}
                          >
                            <Plus size={13} />
                            <span>Add Time Set</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={savingId === u.id}
                          onClick={() => handleSaveAdvisor(u)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            padding: '5px 12px',
                            borderRadius: 6,
                            border: 'none',
                            background: isDirty ? '#0284c7' : '#334155',
                            color: '#ffffff',
                            fontWeight: 700,
                            fontSize: 11,
                            cursor: savingId === u.id ? 'wait' : 'pointer',
                          }}
                        >
                          <Save size={12} />
                          <span>{savingId === u.id ? 'Saving...' : 'Save'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Time Sets Rows (shown only when advisor's Shift is enabled) */}
                    {u.shiftEnabled && (
                      <div style={{ padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {sets.length === 0 ? (
                          <div style={{ fontSize: 12, color: '#94a3b8', fontStyle: 'italic', padding: '4px 0' }}>
                            No active time sets configured for {u.name}. Click &quot;Add Time Set&quot; to add one.
                          </div>
                        ) : (
                          sets.map((ts, idx) => {
                            const overnight = isOvernightWindow(ts.start, ts.end)
                            return (
                              <div
                                key={ts.id || idx}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  flexWrap: 'wrap',
                                  gap: 8,
                                  padding: '7px 10px',
                                  borderRadius: 8,
                                  background: ts.enabled !== false ? '#f8fafc' : '#f1f5f9',
                                  border: '1px solid #e2e8f0',
                                  opacity: ts.enabled !== false ? 1 : 0.6,
                                }}
                              >
                                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer', fontSize: 11, fontWeight: 700, color: ts.enabled !== false ? '#059669' : '#64748b', minWidth: 52 }}>
                                  <input
                                    type="checkbox"
                                    checked={ts.enabled !== false}
                                    onChange={e => handleFieldChange(u.id, idx, 'enabled', e.target.checked)}
                                  />
                                  <span>{ts.enabled !== false ? 'On' : 'Off'}</span>
                                </label>

                                <input
                                  type="text"
                                  value={ts.label || ''}
                                  placeholder={`Timeset ${idx + 1}`}
                                  onChange={e => handleFieldChange(u.id, idx, 'label', e.target.value)}
                                  style={{
                                    flex: '1 1 130px',
                                    minWidth: 110,
                                    padding: '5px 8px',
                                    borderRadius: 6,
                                    border: '1px solid #cbd5e1',
                                    fontSize: 12,
                                    fontWeight: 600,
                                    color: '#0f172a',
                                    background: '#ffffff',
                                  }}
                                />

                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                  <input
                                    type="time"
                                    value={ts.start || '09:00'}
                                    onChange={e => handleFieldChange(u.id, idx, 'start', e.target.value)}
                                    style={{ padding: '5px 8px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12, background: '#ffffff' }}
                                  />
                                  <span style={{ fontSize: 12, color: '#64748b' }}>to</span>
                                  <input
                                    type="time"
                                    value={ts.end || '17:00'}
                                    onChange={e => handleFieldChange(u.id, idx, 'end', e.target.value)}
                                    style={{ padding: '5px 8px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12, background: '#ffffff' }}
                                  />
                                </div>

                                {overnight && (
                                  <span
                                    style={{
                                      fontSize: 10,
                                      fontWeight: 700,
                                      padding: '2px 7px',
                                      borderRadius: 99,
                                      background: '#eef2ff',
                                      color: '#4338ca',
                                    }}
                                  >
                                    Overnight
                                  </span>
                                )}

                                <button
                                  type="button"
                                  onClick={() => handleRemoveTimeSet(u.id, idx)}
                                  style={{
                                    marginLeft: 'auto',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    padding: '5px 7px',
                                    borderRadius: 6,
                                    border: '1px solid #fecaca',
                                    background: '#fef2f2',
                                    color: '#dc2626',
                                    cursor: 'pointer',
                                  }}
                                  title="Remove Time Set"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            )
                          })
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div
          style={{
            padding: '12px 20px',
            borderTop: '1px solid #e2e8f0',
            background: '#f8fafc',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 11,
            color: '#64748b',
          }}
        >
          <span>All time intervals are evaluated in IST (UTC+5:30). Overnight windows (e.g. 8:00 PM to 1:00 AM) are supported automatically.</span>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '7px 16px',
              borderRadius: 7,
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#0f172a',
              fontWeight: 700,
              fontSize: 12,
              cursor: 'pointer',
            }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
