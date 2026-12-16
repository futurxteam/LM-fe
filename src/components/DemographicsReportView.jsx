import React, { useState, useEffect, useCallback, useRef } from 'react'
import {
  PieChart,
  Filter,
  RefreshCw,
  Sparkles,
  MapPin,
  GraduationCap,
  Users,
  ArrowLeft,
  ChevronRight,
  ChevronLeft,
  Search,
  Clock,
} from 'lucide-react'
import { api } from '../api'

export default function DemographicsReportView({ showToast }) {
  const [period, setPeriod] = useState('current_month')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [source, setSource] = useState('All')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  // Dedicated Sub-Page Drilldown State (only fetches backend paginated leads when a demographic item is clicked)
  const [drilldown, setDrilldown] = useState(null) // { dimension, value, title, onlyNewLeads }
  const [drillLeads, setDrillLeads] = useState([])
  const [drillLoading, setDrillLoading] = useState(false)
  const [drillSearch, setDrillSearch] = useState('')
  const [drillOnlyNew, setDrillOnlyNew] = useState(false)
  const [drillPage, setDrillPage] = useState(1)
  const [drillPagination, setDrillPagination] = useState({ page: 1, limit: 30, total: 0, totalPages: 1 })

  const showToastRef = useRef(showToast)
  showToastRef.current = showToast

  const loadReport = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.getDemographicsReport({ period, fromDate, toDate, source })
      if (res?.success) {
        setData(res)
      }
    } catch (err) {
      showToastRef.current?.(err.message || 'Failed to load Demographics Report', 'error')
    } finally {
      setLoading(false)
    }
  }, [period, fromDate, toDate, source])

  useEffect(() => {
    if (period === 'custom' && (!fromDate || !toDate)) return
    loadReport()
  }, [loadReport, period, fromDate, toDate])

  const fetchDrilldownLeads = useCallback(
    async (target, pageNum = 1, searchVal = drillSearch, newOnly = drillOnlyNew) => {
      if (!target) return
      setDrillLoading(true)
      try {
        const res = await api.getDemographicsLeads({
          period,
          fromDate,
          toDate,
          source,
          dimension: target.dimension,
          value: target.value || '',
          onlyNewLeads: newOnly ? 'true' : 'false',
          search: searchVal.trim(),
          page: pageNum,
          limit: 30,
        })
        if (res?.success) {
          setDrillLeads(res.leads || [])
          setDrillPagination(res.pagination || { page: pageNum, limit: 30, total: 0, totalPages: 1 })
        }
      } catch (err) {
        showToast?.(err.message || 'Failed to load leads', 'error')
      } finally {
        setDrillLoading(false)
      }
    },
    [period, fromDate, toDate, source, drillSearch, drillOnlyNew, showToast]
  )

  const openDrilldown = (dimension, value, title, defaultOnlyNew = false) => {
    const next = { dimension, value, title }
    setDrilldown(next)
    setDrillSearch('')
    setDrillOnlyNew(defaultOnlyNew)
    setDrillPage(1)
    fetchDrilldownLeads(next, 1, '', defaultOnlyNew)
  }

  useEffect(() => {
    if (!drilldown) return
    const timer = setTimeout(() => {
      fetchDrilldownLeads(drilldown, drillPage, drillSearch, drillOnlyNew)
    }, 200)
    return () => clearTimeout(timer)
  }, [drilldown, drillPage, drillSearch, drillOnlyNew, fetchDrilldownLeads])

  // ========================================================
  // SUB-PAGE: Backend-Paginated (30/page) Leads List for Selected Demographic Item
  // ========================================================
  if (drilldown) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div
          style={{
            background: '#fff',
            borderRadius: 12,
            border: '1px solid #e2e8f0',
            padding: '14px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              type="button"
              className="btn-pulse-secondary"
              onClick={() => setDrilldown(null)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, padding: '6px 12px' }}
            >
              <ArrowLeft size={14} /> Back to Demographics
            </button>
            <div>
              <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#0f172a' }}>{drilldown.title}</h2>
              <div style={{ fontSize: 12, color: '#64748b' }}>
                Time: <strong>{period.replace('_', ' ')}</strong>
                {drilldown.dimension !== 'source' && source !== 'All' ? ` • Source: ${source}` : ''}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', minWidth: 220 }}>
              <Search size={14} style={{ position: 'absolute', left: 10, top: 10, color: '#94a3b8' }} />
              <input
                type="text"
                value={drillSearch}
                onChange={e => {
                  setDrillSearch(e.target.value)
                  setDrillPage(1)
                }}
                placeholder="Search name, phone, college, advisor..."
                style={{
                  width: '100%',
                  padding: '7px 10px 7px 32px',
                  borderRadius: 8,
                  border: '1px solid #cbd5e1',
                  fontSize: 12,
                }}
              />
            </div>

            {drilldown.dimension !== 'new_leads' && (
              <button
                type="button"
                onClick={() => {
                  setDrillOnlyNew(prev => !prev)
                  setDrillPage(1)
                }}
                style={{
                  padding: '7px 12px',
                  borderRadius: 8,
                  border: drillOnlyNew ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                  background: drillOnlyNew ? '#eff6ff' : '#fff',
                  color: drillOnlyNew ? '#1d4ed8' : '#475569',
                  fontWeight: 700,
                  fontSize: 12,
                  cursor: 'pointer',
                }}
              >
                {drillOnlyNew ? 'Showing New Leads Only' : 'Filter: New Leads Only'}
              </button>
            )}
          </div>
        </div>

        <div className="template-card">
          <div className="template-card-header">
            <h3>{drilldown.title}</h3>
            <span className="header-badge">
              Page {drillPagination.page} of {drillPagination.totalPages} ({drillPagination.total} total lead{drillPagination.total === 1 ? '' : 's'})
            </span>
          </div>

          <div className="template-card-body" style={{ padding: 0 }}>
            {drillLoading ? (
              <div className="data-loader-container">
                <div className="data-loader-spinner" />
                <div className="data-loader-text">Loading leads (Page {drillPage})...</div>
              </div>
            ) : drillLeads.length === 0 ? (
              <div style={{ padding: '44px 20px', textAlign: 'center', color: '#64748b', fontSize: 13 }}>
                No leads found matching this demographic filter.
              </div>
            ) : (
              <div className="leads-table-container">
                <table className="leads-table">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Source &amp; Campaign</th>
                      <th>Course &amp; Qualification</th>
                      <th>Location / College</th>
                      <th>Advisor</th>
                      <th>Stage &amp; Status</th>
                      <th>Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {drillLeads.map(l => (
                      <tr key={l.id}>
                        <td>
                          <div style={{ fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span>{l.fullName}</span>
                            {l.isNewLead && (
                              <span style={{ fontSize: 9, fontWeight: 800, padding: '1px 6px', borderRadius: 99, background: '#2563eb', color: '#fff' }}>
                                NEW
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 12, color: '#0369a1', fontWeight: 600 }}>{l.phone}</div>
                          {l.email && <div style={{ fontSize: 11, color: '#94a3b8' }}>{l.email}</div>}
                        </td>
                        <td>
                          <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 99, background: '#f1f5f9', color: '#334155' }}>
                            {l.resolvedSource}
                          </span>
                          <div style={{ fontSize: 11, color: '#64748b', marginTop: 3 }}>
                            {l.sourceDescription || l.campaignName}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: '#0f172a', fontSize: 12 }}>{l.courseProgram || '—'}</div>
                          <div style={{ fontSize: 11, color: '#64748b' }}>
                            {l.qualification}{l.age ? ` • Age ${l.age}` : ''}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontSize: 12, color: '#1e293b' }}>{l.location}</div>
                          {l.collegeName && <div style={{ fontSize: 11, color: '#0369a1', fontWeight: 600 }}>{l.collegeName}</div>}
                        </td>
                        <td style={{ fontWeight: 600, color: '#1e293b' }}>{l.assignedRepName}</td>
                        <td>
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 800,
                              padding: '3px 8px',
                              borderRadius: 12,
                              background: l.isNewLead ? '#eff6ff' : '#f1f5f9',
                              color: l.isNewLead ? '#1d4ed8' : '#334155',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {l.leadStatus}
                          </span>
                          {l.statusDetail && (
                            <div style={{ fontSize: 11, color: '#64748b', marginTop: 3 }}>{l.statusDetail}</div>
                          )}
                        </td>
                        <td style={{ fontSize: 12, color: '#64748b', whiteSpace: 'nowrap' }}>
                          {new Date(l.createdTime).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination Footer (30 per page) */}
            <div
              style={{
                padding: '12px 16px',
                borderTop: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 12,
                color: '#64748b',
              }}
            >
              <span>
                Showing {drillLeads.length} of {drillPagination.total} lead(s) (30 per page)
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button
                  type="button"
                  disabled={drillPagination.page <= 1}
                  onClick={() => setDrillPage(p => Math.max(1, p - 1))}
                  className="btn-pulse-secondary"
                  style={{ padding: '4px 10px', fontSize: 12, opacity: drillPagination.page <= 1 ? 0.5 : 1 }}
                >
                  <ChevronLeft size={14} />
                </button>
                <span>
                  Page {drillPagination.page} / {drillPagination.totalPages}
                </span>
                <button
                  type="button"
                  disabled={drillPagination.page >= drillPagination.totalPages}
                  onClick={() => setDrillPage(p => Math.min(drillPagination.totalPages, p + 1))}
                  className="btn-pulse-secondary"
                  style={{ padding: '4px 10px', fontSize: 12, opacity: drillPagination.page >= drillPagination.totalPages ? 0.5 : 1 }}
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ========================================================
  // INITIAL PAGE: Pure Demographic Summary & Clickable Cards (No individual leads)
  // ========================================================
  const summary = data?.summary || {}
  const availableSources = data?.availableSources || ['Instagram', 'Facebook', 'College', 'Workshop', 'Referral', 'Other']

  const renderClickableBarList = (title, icon, dimension, items = [], emptyText = 'No records') => (
    <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', padding: 16 }}>
      <div style={{ fontWeight: 800, fontSize: 14, color: '#0f172a', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
        {icon} {title}
      </div>
      <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 12 }}>Click any row to view its leads</div>
      {items.length === 0 ? (
        <div style={{ color: '#94a3b8', fontSize: 12, padding: '12px 0' }}>{emptyText}</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 260, overflowY: 'auto' }}>
          {items.slice(0, 15).map(it => (
            <button
              key={it.name}
              type="button"
              onClick={() => openDrilldown(dimension, it.name, `${title}: ${it.name}`)}
              style={{
                textAlign: 'left',
                width: '100%',
                padding: '7px 9px',
                borderRadius: 8,
                border: '1px solid #f1f5f9',
                background: '#f8fafc',
                cursor: 'pointer',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, marginBottom: 4 }}>
                <span style={{ fontWeight: 600, color: '#1e293b' }}>{it.name}</span>
                <span style={{ color: '#475569', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  {it.total} <span style={{ color: '#0284c7', fontWeight: 600 }}>({it.newLeads} new)</span>
                  <ChevronRight size={13} color="#94a3b8" />
                </span>
              </div>
              <div style={{ height: 5, background: '#e2e8f0', borderRadius: 99, overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${Math.max(4, it.percentage || 0)}%`, background: '#0284c7', borderRadius: 99 }} />
              </div>
            </button>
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
            Filter by time window and Lead Source. Click any Source, Location, Campaign, Qualification, College, or Age Group to view its paginated leads list.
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

      {/* KPI Strip (Matching Leads & New Leads are clickable to open drilldown) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
        <div
          onClick={() => openDrilldown('all', '', `All Matching Leads (${source})`)}
          style={{ background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', padding: 16, cursor: 'pointer' }}
        >
          <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', display: 'flex', justifyContent: 'space-between' }}>
            <span>MATCHING LEADS</span>
            <ChevronRight size={14} color="#94a3b8" />
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', marginTop: 4 }}>{summary.totalLeads || 0}</div>
          <div style={{ fontSize: 11, color: '#0284c7', fontWeight: 600 }}>Click to view leads • {source}</div>
        </div>
        <div
          onClick={() => openDrilldown('new_leads', '', `New Leads (${source})`, true)}
          style={{ background: '#eff6ff', borderRadius: 12, border: '1px solid #bfdbfe', padding: 16, cursor: 'pointer' }}
        >
          <div style={{ fontSize: 11, fontWeight: 700, color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Sparkles size={13} /> NEW LEADS (INITIAL)
            </span>
            <ChevronRight size={14} color="#2563eb" />
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#1e3a8a', marginTop: 4 }}>{summary.newLeadsCount || 0}</div>
          <div style={{ fontSize: 11, color: '#2563eb', fontWeight: 600 }}>Click to view NEW LEADs</div>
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
          {/* Source Breakdown Cards (Click any source to open its paginated leads sub-page) */}
          <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', padding: 16 }}>
            <div style={{ fontWeight: 800, fontSize: 14, color: '#0f172a', marginBottom: 4 }}>
              Lead Source Breakdown
            </div>
            <div style={{ fontSize: 11, color: '#64748b', marginBottom: 12 }}>
              Click any Lead Source card (e.g., Instagram, Facebook, College, Workshop) to open its paginated leads list.
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {(data?.sourceBreakdown || []).map(sb => (
                <button
                  key={sb.name}
                  type="button"
                  onClick={() => openDrilldown('source', sb.name, `Source: ${sb.name}`)}
                  style={{
                    padding: '10px 16px',
                    borderRadius: 10,
                    border: '1px solid #cbd5e1',
                    background: '#f8fafc',
                    color: '#0f172a',
                    cursor: 'pointer',
                    textAlign: 'left',
                    minWidth: 160,
                  }}
                >
                  <div style={{ fontSize: 13, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span>{sb.name}</span>
                    <ChevronRight size={14} color="#0284c7" />
                  </div>
                  <div style={{ fontSize: 11, color: '#475569', marginTop: 3 }}>
                    <strong>{sb.total}</strong> leads • <strong style={{ color: '#0284c7' }}>{sb.newLeads} new</strong> • {sb.converted} conv
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* 5-Card Demographic Breakdown Grid (All rows clickable -> backend paginated sub-page) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: 14 }}>
            {renderClickableBarList('By Location / District', <MapPin size={15} color="#0284c7" />, 'location', data?.locationBreakdown)}
            {renderClickableBarList('By Campaign', <Users size={15} color="#7e22ce" />, 'campaign', data?.campaignBreakdown)}
            {renderClickableBarList('By Qualification', <GraduationCap size={15} color="#059669" />, 'qualification', data?.qualificationBreakdown)}
            {renderClickableBarList('By College', <GraduationCap size={15} color="#d97706" />, 'college', data?.collegeBreakdown, 'No college names recorded in this filter')}
            {renderClickableBarList('By Age Group', <Clock size={15} color="#4f46e5" />, 'age', data?.ageGroupBreakdown)}
          </div>
        </>
      )}
    </div>
  )
}
