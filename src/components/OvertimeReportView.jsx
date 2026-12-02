import React, { useState, useEffect, useCallback } from 'react'
import { Clock, Sun, Moon, AlertTriangle, RefreshCw, Users, ChevronRight, ArrowLeft } from 'lucide-react'
import { api } from '../api'

export default function OvertimeReportView({ showToast }) {
  const [period, setPeriod] = useState('till_date')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('reps') // 'reps' | 'log' | 'pool'
  const [selectedRep, setSelectedRep] = useState(null)

  const loadReport = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.getOvertimeReport({ period, fromDate, toDate })
      if (res?.success) {
        setData(res)
      }
    } catch (err) {
      showToast?.(err.message || 'Failed to load Overtime & Shift Report', 'error')
    } finally {
      setLoading(false)
    }
  }, [period, fromDate, toDate, showToast])

  useEffect(() => {
    if (period === 'custom' && (!fromDate || !toDate)) return
    loadReport()
  }, [loadReport, period, fromDate, toDate])

  const summary = data?.summary || {}
  const byRep = data?.bySalesRep || []
  const overtimeLog = data?.overtimeLeadLog || []
  const poolLeads = data?.poolAfterHoursLeads || []

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header & Filters */}
      <div
        style={{
          background: '#fff',
          borderRadius: 12,
          border: '1px solid #e2e8f0',
          padding: '16px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Clock size={19} color="#4f46e5" /> Shift Hours &amp; Overtime Report (IST)
          </h2>
          <p style={{ margin: '3px 0 0', fontSize: 12, color: '#64748b' }}>
            Dynamically classifies leads into Normal Shift, Overtime, and Other Hours using each counselor&apos;s custom schedule.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <select
            value={period}
            onChange={e => setPeriod(e.target.value)}
            style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, fontWeight: 600 }}
          >
            <option value="today">Today</option>
            <option value="this_week">This Week</option>
            <option value="current_month">This Month</option>
            <option value="last_month">Last Month</option>
            <option value="till_date">Till Date</option>
            <option value="custom">Custom Range</option>
          </select>

          {period === 'custom' && (
            <>
              <input
                type="date"
                value={fromDate}
                onChange={e => setFromDate(e.target.value)}
                style={{ padding: '6px 8px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 12 }}
              />
              <span style={{ fontSize: 12, color: '#64748b' }}>to</span>
              <input
                type="date"
                value={toDate}
                onChange={e => setToDate(e.target.value)}
                style={{ padding: '6px 8px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 12 }}
              />
            </>
          )}

          <button
            type="button"
            onClick={loadReport}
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
      </div>

      {/* KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
        <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', padding: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', display: 'flex', alignItems: 'center', gap: 5 }}>
            <Sun size={13} color="#d97706" /> NORMAL SHIFT LEADS
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', marginTop: 4 }}>{summary.normalCount || 0}</div>
          <div style={{ fontSize: 11, color: '#16a34a', fontWeight: 600 }}>Contacted: {summary.normalContactRate || 0}%</div>
        </div>

        <div style={{ background: '#eef2ff', borderRadius: 12, border: '1px solid #c7d2fe', padding: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#4338ca', display: 'flex', alignItems: 'center', gap: 5 }}>
            <Moon size={13} color="#4f46e5" /> OVERTIME LEADS
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#312e81', marginTop: 4 }}>{summary.overtimeCount || 0}</div>
          <div style={{ fontSize: 11, color: '#4338ca', fontWeight: 600 }}>
            Contacted: {summary.overtimeContactRate || 0}% • Conv: {summary.overtimeConverted || 0}
          </div>
        </div>

        <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', padding: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b' }}>OTHER HOURS LEADS</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', marginTop: 4 }}>{summary.otherHoursCount || 0}</div>
          <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>Contacted: {summary.otherHoursContactRate || 0}%</div>
        </div>

        <div style={{ background: '#fffbeb', borderRadius: 12, border: '1px solid #fde68a', padding: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#92400e', display: 'flex', alignItems: 'center', gap: 5 }}>
            <AlertTriangle size={13} color="#d97706" /> AFTER-HOURS POOL
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#92400e', marginTop: 4 }}>{summary.poolAfterHoursCount || 0}</div>
          <div style={{ fontSize: 11, color: '#b45309', fontWeight: 600 }}>Routed to Pool + Telegram Alert</div>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {[
          { id: 'reps', label: `By Sales Rep (${byRep.length})` },
          { id: 'log', label: `Overtime & Other Hours Log (${overtimeLog.length})` },
          { id: 'pool', label: `After-Hours System Pool (${poolLeads.length})` },
        ].map(t => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setActiveTab(t.id)
              setSelectedRep(null)
            }}
            style={{
              padding: '8px 14px',
              borderRadius: 8,
              border: activeTab === t.id ? '1.5px solid #4f46e5' : '1px solid #cbd5e1',
              background: activeTab === t.id ? '#eef2ff' : '#fff',
              color: activeTab === t.id ? '#3730a3' : '#475569',
              fontWeight: 700,
              fontSize: 12,
              cursor: 'pointer',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ padding: 40, textAlign: 'center', background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', color: '#64748b' }}>
          Loading Overtime &amp; Shift analytics...
        </div>
      ) : selectedRep ? (
        <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
          <div style={{ padding: '14px 18px', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button
                type="button"
                onClick={() => setSelectedRep(null)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '6px 10px', borderRadius: 6, border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', fontSize: 12, fontWeight: 600 }}
              >
                <ArrowLeft size={13} /> Back
              </button>
              <div style={{ fontWeight: 800, fontSize: 15, color: '#0f172a' }}>
                {selectedRep.name} — Shift Leads ({selectedRep.leads?.length || 0})
              </div>
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                  <th style={{ padding: '10px 14px' }}>Lead</th>
                  <th style={{ padding: '10px 14px' }}>Phone</th>
                  <th style={{ padding: '10px 14px' }}>Shift Window</th>
                  <th style={{ padding: '10px 14px' }}>Stage</th>
                  <th style={{ padding: '10px 14px' }}>Assigned At</th>
                </tr>
              </thead>
              <tbody>
                {(selectedRep.leads || []).map(l => (
                  <tr key={l.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '10px 14px', fontWeight: 600 }}>{l.fullName}</td>
                    <td style={{ padding: '10px 14px' }}>{l.phone}</td>
                    <td style={{ padding: '10px 14px' }}>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: 99,
                          background: l.shiftBucket === 'Overtime' ? '#eef2ff' : l.shiftBucket === 'Normal' ? '#ecfdf5' : '#fef3c7',
                          color: l.shiftBucket === 'Overtime' ? '#4338ca' : l.shiftBucket === 'Normal' ? '#047857' : '#92400e',
                        }}
                      >
                        {l.shiftBucket}
                      </span>
                    </td>
                    <td style={{ padding: '10px 14px' }}>{l.leadStatus}</td>
                    <td style={{ padding: '10px 14px', fontSize: 12, color: '#64748b' }}>
                      {new Date(l.assignedAt).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === 'reps' ? (
        <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                  <th style={{ padding: '11px 14px' }}>Sales Advisor</th>
                  <th style={{ padding: '11px 14px' }}>Configured Schedule (IST)</th>
                  <th style={{ padding: '11px 14px' }}>Normal Leads</th>
                  <th style={{ padding: '11px 14px' }}>Overtime Leads</th>
                  <th style={{ padding: '11px 14px' }}>Other Hours</th>
                  <th style={{ padding: '11px 14px' }}>OT Conversions</th>
                  <th style={{ padding: '11px 14px', textAlign: 'right' }}>Details</th>
                </tr>
              </thead>
              <tbody>
                {byRep.map(r => (
                  <tr
                    key={r.repId}
                    onClick={() => setSelectedRep(r)}
                    style={{ borderBottom: '1px solid #f1f5f9', cursor: 'pointer' }}
                  >
                    <td style={{ padding: '11px 14px' }}>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{r.name}</div>
                      <div style={{ fontSize: 11, color: '#64748b' }}>{r.title}</div>
                    </td>
                    <td style={{ padding: '11px 14px', fontSize: 12 }}>
                      <div>Normal: <strong>{r.shiftSchedule.normalStart} – {r.shiftSchedule.normalEnd}</strong></div>
                      <div style={{ color: r.shiftSchedule.overtimeEnabled ? '#4f46e5' : '#94a3b8' }}>
                        Overtime: {r.shiftSchedule.overtimeEnabled ? `${r.shiftSchedule.overtimeStart} – ${r.shiftSchedule.overtimeEnd}` : 'Disabled'}
                      </div>
                    </td>
                    <td style={{ padding: '11px 14px' }}>
                      <div style={{ fontWeight: 700 }}>{r.normalLeads}</div>
                      <div style={{ fontSize: 11, color: '#16a34a' }}>{r.normalContactRate}% contacted</div>
                    </td>
                    <td style={{ padding: '11px 14px' }}>
                      <div style={{ fontWeight: 800, color: '#4338ca' }}>{r.overtimeLeads}</div>
                      <div style={{ fontSize: 11, color: '#6366f1' }}>{r.overtimeContactRate}% contacted</div>
                    </td>
                    <td style={{ padding: '11px 14px' }}>
                      <div style={{ fontWeight: 700 }}>{r.otherHoursLeads}</div>
                      <div style={{ fontSize: 11, color: '#64748b' }}>{r.otherHoursContactRate}% contacted</div>
                    </td>
                    <td style={{ padding: '11px 14px', fontWeight: 700, color: '#16a34a' }}>{r.overtimeConverted}</td>
                    <td style={{ padding: '11px 14px', textAlign: 'right' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#0284c7', fontWeight: 700, fontSize: 12 }}>
                        View <ChevronRight size={14} />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === 'log' ? (
        <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
          {overtimeLog.length === 0 ? (
            <div style={{ padding: 36, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
              No Overtime or Other Hours leads recorded in this date range.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                    <th style={{ padding: '10px 14px' }}>Lead</th>
                    <th style={{ padding: '10px 14px' }}>Advisor</th>
                    <th style={{ padding: '10px 14px' }}>Window</th>
                    <th style={{ padding: '10px 14px' }}>Source</th>
                    <th style={{ padding: '10px 14px' }}>Stage</th>
                    <th style={{ padding: '10px 14px' }}>Assigned At</th>
                  </tr>
                </thead>
                <tbody>
                  {overtimeLog.map(l => (
                    <tr key={l.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '10px 14px' }}>
                        <div style={{ fontWeight: 600 }}>{l.fullName}</div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>{l.phone}</div>
                      </td>
                      <td style={{ padding: '10px 14px', fontWeight: 600 }}>{l.assignedRepName}</td>
                      <td style={{ padding: '10px 14px' }}>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: 99,
                            background: l.shiftBucket === 'Overtime' ? '#eef2ff' : '#fef3c7',
                            color: l.shiftBucket === 'Overtime' ? '#4338ca' : '#92400e',
                          }}
                        >
                          {l.shiftBucket}
                        </span>
                      </td>
                      <td style={{ padding: '10px 14px' }}>{l.source}</td>
                      <td style={{ padding: '10px 14px' }}>{l.leadStatus}</td>
                      <td style={{ padding: '10px 14px', fontSize: 12, color: '#64748b' }}>
                        {new Date(l.assignedAt).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
          {poolLeads.length === 0 ? (
            <div style={{ padding: 36, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
              No after-hours leads currently waiting in the System Pool.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                    <th style={{ padding: '10px 14px' }}>Lead</th>
                    <th style={{ padding: '10px 14px' }}>Phone</th>
                    <th style={{ padding: '10px 14px' }}>Course</th>
                    <th style={{ padding: '10px 14px' }}>Source</th>
                    <th style={{ padding: '10px 14px' }}>Arrived At</th>
                  </tr>
                </thead>
                <tbody>
                  {poolLeads.map(l => (
                    <tr key={l.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '10px 14px', fontWeight: 600 }}>{l.fullName}</td>
                      <td style={{ padding: '10px 14px' }}>{l.phone}</td>
                      <td style={{ padding: '10px 14px' }}>{l.courseProgram || '—'}</td>
                      <td style={{ padding: '10px 14px' }}>{l.leadSource || l.platform || '—'}</td>
                      <td style={{ padding: '10px 14px', fontSize: 12, color: '#64748b' }}>
                        {new Date(l.createdTime || l.createdAt).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

