import React, { useState, useEffect, useCallback } from 'react'
import { PieChart, Filter, RefreshCw, Sparkles, MapPin, GraduationCap, Users } from 'lucide-react'
import { api } from '../api'

export default function DemographicsReportView({ showToast }) {
  const [period, setPeriod] = useState('till_date')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [source, setSource] = useState('All')
  const [listMode, setListMode] = useState('all') // 'all' | 'new'
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  const loadReport = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.getDemographicsReport({ period, fromDate, toDate, source })
      if (res?.success) {
        setData(res)
      }
    } catch (err) {
      showToast?.(err.message || 'Failed to load Demographics Report', 'error')
    } finally {
      setLoading(false)
    }
  }, [period, fromDate, toDate, source, showToast])

  useEffect(() => {
    if (period === 'custom' && (!fromDate || !toDate)) return
    loadReport()
  }, [loadReport, period, fromDate, toDate])

  const summary = data?.summary || {}
  const availableSources = data?.availableSources || ['Instagram', 'Facebook', 'College', 'Workshop', 'Referral', 'Other']
  const displayedLeads = listMode === 'new' ? (data?.newLeads || []) : (data?.leads || [])

  const renderBarList = (title, icon, items = [], emptyText = 'No records') => (
    <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', padding: 16 }}>
      <div style={{ fontWeight: 800, fontSize: 14, color: '#0f172a', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
        {icon} {title}
      </div>
      {items.length === 0 ? (
        <div style={{ color: '#94a3b8', fontSize: 12, padding: '12px 0' }}>{emptyText}</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 9, maxHeight: 240, overflowY: 'auto' }}>
          {items.slice(0, 12).map(it => (
            <div key={it.name}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 3 }}>
                <span style={{ fontWeight: 600, color: '#1e293b' }}>{it.name}</span>
                <span style={{ color: '#475569', fontWeight: 700 }}>
                  {it.total} <span style={{ color: '#0284c7', fontWeight: 600 }}>({it.newLeads} new)</span>
                </span>
              </div>
              <div style={{ height: 6, background: '#f1f5f9', borderRadius: 99, overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${Math.max(4, it.percentage || 0)}%`, background: '#0284c7', borderRadius: 99 }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Filter Bar */}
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
            <PieChart size={19} color="#0284c7" /> Lead Demographics &amp; Source Report
          </h2>
          <p style={{ margin: '3px 0 0', fontSize: 12, color: '#64748b' }}>
            Filter by time window and Lead Source (honoring Admin campaign-to-source mappings) to inspect leads &amp; New Leads.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Filter size={13} color="#64748b" />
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
          </div>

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

          <select
            value={source}
            onChange={e => setSource(e.target.value)}
            style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid #0284c7', background: '#eff6ff', color: '#0369a1', fontSize: 13, fontWeight: 700 }}
          >
            <option value="All">All Sources</option>
            {availableSources.map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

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
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
        <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', padding: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b' }}>MATCHING LEADS</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', marginTop: 4 }}>{summary.totalLeads || 0}</div>
          <div style={{ fontSize: 11, color: '#64748b' }}>Source: {source}</div>
        </div>
        <div style={{ background: '#eff6ff', borderRadius: 12, border: '1px solid #bfdbfe', padding: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#1d4ed8', display: 'flex', alignItems: 'center', gap: 4 }}>
            <Sparkles size={13} /> NEW LEADS (INITIAL)
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#1e3a8a', marginTop: 4 }}>{summary.newLeadsCount || 0}</div>
          <div style={{ fontSize: 11, color: '#2563eb', fontWeight: 600 }}>Stage: NEW LEAD</div>
        </div>
        <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', padding: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b' }}>CONTACTED</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', marginTop: 4 }}>{summary.contactedCount || 0}</div>
          <div style={{ fontSize: 11, color: '#16a34a', fontWeight: 600 }}>{summary.contactRate || 0}% contact rate</div>
        </div>
        <div style={{ background: '#f0fdf4', borderRadius: 12, border: '1px solid #bbf7d0', padding: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#166534' }}>CONVERTED / ONBOARDED</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#14532d', marginTop: 4 }}>{summary.convertedCount || 0}</div>
          <div style={{ fontSize: 11, color: '#15803d', fontWeight: 600 }}>{summary.conversionRate || 0}% conversion</div>
        </div>
      </div>

      {loading ? (
        <div style={{ padding: 40, textAlign: 'center', background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', color: '#64748b' }}>
          Loading demographics report...
        </div>
      ) : (
        <>
          {/* Source Breakdown Pills */}
          <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', padding: 16 }}>
            <div style={{ fontWeight: 800, fontSize: 14, color: '#0f172a', marginBottom: 10 }}>
              Lead Source Breakdown (Click any source to filter)
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {(data?.sourceBreakdown || []).map(sb => {
                const active = source.toLowerCase() === sb.name.toLowerCase()
                return (
                  <button
                    key={sb.name}
                    type="button"
                    onClick={() => setSource(active ? 'All' : sb.name)}
                    style={{
                      padding: '8px 14px',
                      borderRadius: 10,
                      border: active ? '2px solid #0284c7' : '1px solid #cbd5e1',
                      background: active ? '#eff6ff' : '#f8fafc',
                      color: '#0f172a',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <div style={{ fontSize: 12, fontWeight: 800 }}>{sb.name}</div>
                    <div style={{ fontSize: 11, color: '#475569' }}>
                      {sb.total} leads • <strong style={{ color: '#0284c7' }}>{sb.newLeads} new</strong> • {sb.converted} conv
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* 4-Card Demographic Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: 14 }}>
            {renderBarList('By Location / District', <MapPin size={15} color="#0284c7" />, data?.locationBreakdown)}
            {renderBarList('By Campaign', <Users size={15} color="#7e22ce" />, data?.campaignBreakdown)}
            {renderBarList('By Qualification', <GraduationCap size={15} color="#059669" />, data?.qualificationBreakdown)}
            {renderBarList('By College', <GraduationCap size={15} color="#d97706" />, data?.collegeBreakdown, 'No college names recorded in this filter')}
          </div>

          {/* Matching Leads & New Leads Drilldown Table */}
          <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
            <div
              style={{
                padding: '12px 16px',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setListMode('all')}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 8,
                    border: listMode === 'all' ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
                    background: listMode === 'all' ? '#eff6ff' : '#fff',
                    color: listMode === 'all' ? '#0369a1' : '#475569',
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  All Matching Leads ({data?.leads?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => setListMode('new')}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 8,
                    border: listMode === 'new' ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
                    background: listMode === 'new' ? '#eff6ff' : '#fff',
                    color: listMode === 'new' ? '#0369a1' : '#475569',
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  New Leads Only ({data?.newLeads?.length || 0})
                </button>
              </div>
            </div>

            {displayedLeads.length === 0 ? (
              <div style={{ padding: 32, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
                No leads match the selected time window and source filter.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                      <th style={{ padding: '10px 14px' }}>Student</th>
                      <th style={{ padding: '10px 14px' }}>Source</th>
                      <th style={{ padding: '10px 14px' }}>Location / College</th>
                      <th style={{ padding: '10px 14px' }}>Advisor</th>
                      <th style={{ padding: '10px 14px' }}>Stage</th>
                      <th style={{ padding: '10px 14px' }}>Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayedLeads.map(l => (
                      <tr key={l.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '10px 14px' }}>
                          <div style={{ fontWeight: 600, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6 }}>
                            {l.fullName}
                            {l.isNewLead && (
                              <span style={{ fontSize: 9, fontWeight: 800, padding: '1px 6px', borderRadius: 99, background: '#2563eb', color: '#fff' }}>
                                NEW
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 11, color: '#64748b' }}>{l.phone}</div>
                        </td>
                        <td style={{ padding: '10px 14px' }}>
                          <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 99, background: '#f1f5f9', color: '#334155' }}>
                            {l.resolvedSource}
                          </span>
                          {l.sourceDescription && (
                            <div style={{ fontSize: 10, color: '#64748b', marginTop: 2 }}>{l.sourceDescription}</div>
                          )}
                        </td>
                        <td style={{ padding: '10px 14px' }}>
                          <div>{l.location}</div>
                          {l.collegeName && <div style={{ fontSize: 11, color: '#0369a1' }}>{l.collegeName}</div>}
                        </td>
                        <td style={{ padding: '10px 14px', fontWeight: 600 }}>{l.assignedRepName}</td>
                        <td style={{ padding: '10px 14px' }}>{l.leadStatus}</td>
                        <td style={{ padding: '10px 14px', fontSize: 12, color: '#64748b' }}>
                          {new Date(l.createdTime).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}

