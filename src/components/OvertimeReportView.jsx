import React, { useState, useEffect, useCallback, useRef } from 'react'
import { Clock, AlertTriangle, RefreshCw, ChevronRight, ArrowLeft, Layers, Settings } from 'lucide-react'
import { api } from '../api'
import TeamShiftsPanel from './TeamShiftsPanel'

export default function OvertimeReportView({ showToast }) {
  const [period, setPeriod] = useState('current_month')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('reps') // 'reps' | 'log' | 'pool'
  const [selectedRep, setSelectedRep] = useState(null)
  const [showShiftsModal, setShowShiftsModal] = useState(false)

  const showToastRef = useRef(showToast)
  showToastRef.current = showToast

  const loadReport = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.getOvertimeReport({ period, fromDate, toDate })
      if (res?.success) {
        setData(res)
      }
    } catch (err) {
      showToastRef.current?.(err.message || 'Failed to load Shift & Time Sets Report', 'error')
    } finally {
      setLoading(false)
    }
  }, [period, fromDate, toDate])

  useEffect(() => {
    if (period === 'custom' && (!fromDate || !toDate)) return
    loadReport()
  }, [loadReport, period, fromDate, toDate])

  const summary = data?.summary || {}
  const timeSetBreakdown = data?.timeSetBreakdown || []
  const byRep = data?.bySalesRep || []
  const leadLog = data?.leadLog || []
  const poolLeads = data?.poolAfterHoursLeads || []
  const shiftRoutingEnabled = Boolean(data?.meta?.shiftRoutingEnabled)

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
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Clock size={19} color="#4f46e5" /> Shift &amp; Active Time Sets Report (IST)
            </h2>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                padding: '3px 9px',
                borderRadius: 99,
                background: shiftRoutingEnabled ? '#dcfce7' : '#f1f5f9',
                color: shiftRoutingEnabled ? '#166534' : '#475569',
              }}
            >
              Shift Routing: {shiftRoutingEnabled ? 'Enabled' : 'Disabled (24/7)'}
            </span>
          </div>
          <p style={{ margin: '3px 0 0', fontSize: 12, color: '#64748b' }}>
            Dynamically classifies leads across each advisor&apos;s custom Active Time Sets (e.g. Timeset 1, Timeset 2, Timeset 3).
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setShowShiftsModal(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '7px 12px',
              borderRadius: 8,
              border: '1px solid #c7d2fe',
              background: '#eef2ff',
              color: '#3730a3',
              fontWeight: 700,
              fontSize: 12,
              cursor: 'pointer',
            }}
          >
            <Settings size={13} /> Configure Shift &amp; Time Sets
          </button>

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
          <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b' }}>TOTAL ASSIGNED LEADS</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', marginTop: 4 }}>{summary.totalAssigned || 0}</div>
          <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>Across all active advisors</div>
        </div>

        <div style={{ background: '#eef2ff', borderRadius: 12, border: '1px solid #c7d2fe', padding: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#4338ca', display: 'flex', alignItems: 'center', gap: 5 }}>
            <Layers size={13} color="#4f46e5" /> INSIDE ACTIVE TIME SETS
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#312e81', marginTop: 4 }}>{summary.inTimeSetCount || 0}</div>
          <div style={{ fontSize: 11, color: '#4338ca', fontWeight: 600 }}>
            Contacted: {summary.inTimeSetContactRate || 0}% • Conv: {summary.inTimeSetConverted || 0}
          </div>
        </div>

        <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', padding: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b' }}>OUTSIDE TIME SETS</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', marginTop: 4 }}>{summary.outsideCount || 0}</div>
          <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>Contacted: {summary.outsideContactRate || 0}%</div>
        </div>

        <div style={{ background: '#fffbeb', borderRadius: 12, border: '1px solid #fde68a', padding: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#92400e', display: 'flex', alignItems: 'center', gap: 5 }}>
            <AlertTriangle size={13} color="#d97706" /> SYSTEM POOL (NO ACTIVE SHIFT)
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#92400e', marginTop: 4 }}>{summary.poolAfterHoursCount || 0}</div>
          <div style={{ fontSize: 11, color: '#b45309', fontWeight: 600 }}>Routed when Shift Routing is ON</div>
        </div>
      </div>

      {/* Dynamic Time Set Breakdown Pills */}
      {timeSetBreakdown.length > 0 && (
        <div
          style={{
            background: '#fff',
            borderRadius: 12,
            border: '1px solid #e2e8f0',
            padding: '12px 16px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <span style={{ fontSize: 12, fontWeight: 700, color: '#334155' }}>Breakdown by Time Set:</span>
          {timeSetBreakdown.map(ts => {
            const rate = ts.count > 0 ? Math.round((ts.contacted / ts.count) * 100) : 0
            return (
              <span
                key={ts.label}
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  padding: '4px 10px',
                  borderRadius: 99,
                  background: '#f0f9ff',
                  border: '1px solid #bae6fd',
                  color: '#0369a1',
                }}
              >
                {ts.label}: {ts.count} ({rate}% contacted)
              </span>
            )
          })}
        </div>
      )}

      {/* Sub-Tabs */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {[
          { id: 'reps', label: `By Sales Advisor (${byRep.length})` },
          { id: 'log', label: `Time Set Lead Log (${leadLog.length})` },
          { id: 'pool', label: `System Pool (${poolLeads.length})` },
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
          Loading Shift &amp; Active Time Sets report...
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
                  <th style={{ padding: '10px 14px' }}>Time Set</th>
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
                          background: l.isInTimeSet ? '#ecfdf5' : '#fef3c7',
                          color: l.isInTimeSet ? '#047857' : '#92400e',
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
                  <th style={{ padding: '11px 14px' }}>Configured Time Sets (IST)</th>
                  <th style={{ padding: '11px 14px' }}>In Active Time Sets</th>
                  <th style={{ padding: '11px 14px' }}>Outside Time Sets</th>
                  <th style={{ padding: '11px 14px' }}>Conversions</th>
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
                      {!r.shiftEnabled ? (
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: 99,
                            background: '#f1f5f9',
                            color: '#475569',
                          }}
                        >
                          Shift Off (24/7)
                        </span>
                      ) : (r.timeSets || []).length === 0 ? (
                        <span style={{ color: '#94a3b8' }}>No Time Sets</span>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                          {(r.timeSets || []).map((ts, i) => (
                            <div key={ts.id || i} style={{ color: ts.enabled !== false ? '#0f172a' : '#94a3b8' }}>
                              <strong>{ts.label}:</strong> {ts.start} – {ts.end}
                              {ts.enabled === false ? ' (Off)' : ''}
                              {r.byTimeSet?.[ts.label] ? (
                                <span style={{ marginLeft: 6, fontSize: 11, color: '#4f46e5', fontWeight: 700 }}>
                                  ({r.byTimeSet[ts.label]})
                                </span>
                              ) : null}
                            </div>
                          ))}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '11px 14px' }}>
                      <div style={{ fontWeight: 800, color: '#4338ca' }}>{r.inTimeSetLeads || 0}</div>
                      <div style={{ fontSize: 11, color: '#16a34a' }}>{r.inTimeSetContactRate || 0}% contacted</div>
                    </td>
                    <td style={{ padding: '11px 14px' }}>
                      <div style={{ fontWeight: 700 }}>{r.outsideLeads || 0}</div>
                      <div style={{ fontSize: 11, color: '#64748b' }}>{r.outsideContactRate || 0}% contacted</div>
                    </td>
                    <td style={{ padding: '11px 14px', fontWeight: 700, color: '#16a34a' }}>{r.inTimeSetConverted || 0}</td>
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
          {leadLog.length === 0 ? (
            <div style={{ padding: 36, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
              No assigned leads recorded in this date range.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                    <th style={{ padding: '10px 14px' }}>Lead</th>
                    <th style={{ padding: '10px 14px' }}>Advisor</th>
                    <th style={{ padding: '10px 14px' }}>Time Set</th>
                    <th style={{ padding: '10px 14px' }}>Source</th>
                    <th style={{ padding: '10px 14px' }}>Stage</th>
                    <th style={{ padding: '10px 14px' }}>Assigned At</th>
                  </tr>
                </thead>
                <tbody>
                  {leadLog.map(l => (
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
                            background: l.isInTimeSet ? '#eef2ff' : '#fef3c7',
                            color: l.isInTimeSet ? '#4338ca' : '#92400e',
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

      <TeamShiftsPanel
        isOpen={showShiftsModal}
        onClose={() => {
          setShowShiftsModal(false)
          loadReport()
        }}
        showToast={showToast}
      />
    </div>
  )
}
