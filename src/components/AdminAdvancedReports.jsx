import React, { useState, useEffect } from 'react'
import {
  Flame,
  Sun,
  Snowflake,
  RotateCcw,
  Download,
  RefreshCw,
  Search,
  Settings,
  TrendingUp,
  IndianRupee,
  Users,
  Layers,
  History,
  Trash2,
  Sparkles,
  Building2,
  BarChart3,
  X,
} from 'lucide-react'
import { api } from '../api'
import { formatINR, getStatusBadgeStyle, getHeatBadgeStyle } from '../constants/leadLifecycle'
import InfoHint from './InfoHint'
import ReportLeadsDrilldownModal from './ReportLeadsDrilldownModal'

function downloadCsv(filename, headers, rows) {
  const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`
  const csv = [headers.map(esc).join(','), ...rows.map(r => r.map(esc).join(','))].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export default function AdminAdvancedReports({
  salesReps = [],
  forcedSubTab = null,
  onBack,
  onOpenSettings,
  onInspectLeadById,
  onRefreshParent,
  showNotify,
}) {
  const [subTab, setSubTab] = useState(forcedSubTab || 'heat') // 'heat' | 'groups' | 'lifecycle' | 'recycle' | 'finance' | 'counselors'

  useEffect(() => {
    if (forcedSubTab) {
      setSubTab(forcedSubTab)
    }
  }, [forcedSubTab])
  const [loading, setLoading] = useState(true)
  const [report, setReport] = useState(null)
  const [drilldownReq, setDrilldownReq] = useState(null)

  // Filters & Backend Pagination
  const [heatFilter, setHeatFilter] = useState('All')
  const [repFilter, setRepFilter] = useState('All')
  const [period, setPeriod] = useState('current_month') // 'current_month' | 'till_date' | 'custom'
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [search, setSearch] = useState('')
  const [lostSearch, setLostSearch] = useState('')
  const [heatPage, setHeatPage] = useState(1)
  const [heatLimit, setHeatLimit] = useState(30)
  const [recyclePage, setRecyclePage] = useState(1)
  const [recycleLimit, setRecycleLimit] = useState(30)
  const [maxLostPage, setMaxLostPage] = useState(1)
  const [maxLostLimit, setMaxLostLimit] = useState(30)

  // Table 1 (Below Threshold Recyclable Lost) state
  const [selectedRecycleIds, setSelectedRecycleIds] = useState([])
  const [selectAllRecyclable, setSelectAllRecyclable] = useState(false)
  const [recycleDestination, setRecycleDestination] = useState('round-robin') // 'round-robin' | 'pool' | repId

  // Table 2 (Max-Limit Exceeded Lost) state
  const [selectedMaxLostIds, setSelectedMaxLostIds] = useState([])
  const [selectAllMaxLost, setSelectAllMaxLost] = useState(false)
  const [maxLostRecycleDest, setMaxLostRecycleDest] = useState('round-robin') // 'round-robin' | 'pool' | repId

  const [recycling, setRecycling] = useState(false)

  const loadReport = async () => {
    if (period === 'custom' && (!fromDate || !toDate)) return
    setLoading(true)
    try {
      const res = await api.getAdvancedReports({
        heatTier: heatFilter,
        repId: repFilter,
        period,
        fromDate: period === 'custom' ? fromDate : '',
        toDate: period === 'custom' ? toDate : '',
        search,
        lostSearch,
        page: heatPage,
        limit: heatLimit,
        recyclePage,
        recycleLimit,
        maxLostPage,
        maxLostLimit,
      })
      setReport(res)
    } catch (err) {
      showNotify?.('error', err.message || 'Failed to load advanced reports')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadReport()
  }, [heatFilter, repFilter, period, fromDate, toDate, search, lostSearch, heatPage, heatLimit, recyclePage, recycleLimit, maxLostPage, maxLostLimit])

  const parseRecycleDest = dest => {
    if (dest === 'round-robin') return { recycleMethod: 'round-robin', label: 'Auto Round-Robin' }
    if (!dest || dest === 'pool') return { recycleMethod: 'pool', label: 'System Pool (Unassigned)' }
    const rep = salesReps.find(r => String(r.id) === String(dest))
    return { recycleMethod: 'specific', targetRepId: dest, label: rep?.name || 'Selected Counselor' }
  }

  const handleRecycleSingle = async (lead, destValue, force = false) => {
    const { recycleMethod, targetRepId, label } = parseRecycleDest(destValue)
    const actionLabel = force ? 'Admin Override Recycle' : 'Recycle'
    if (
      !window.confirm(
        `${actionLabel} LOST lead "${lead.fullName}" (Cycle #${(lead.cycleNumber || 1) + 1}) via ${label}?`
      )
    ) {
      return
    }
    setRecycling(true)
    try {
      const res = await api.recycleLead(lead.id, { recycleMethod, targetRepId, force })
      showNotify?.('success', res.message || 'Lead recycled!')
      setSelectedRecycleIds(prev => prev.filter(id => id !== lead.id))
      setSelectedMaxLostIds(prev => prev.filter(id => id !== lead.id))
      await loadReport()
      onRefreshParent?.()
    } catch (err) {
      showNotify?.('error', err.message || 'Failed to recycle lead')
    } finally {
      setRecycling(false)
    }
  }

  const handleBulkRecycle = async (scope = 'recyclable') => {
    const isMaxScope = scope === 'max_lost'
    const applyAll = isMaxScope ? selectAllMaxLost : selectAllRecyclable
    const ids = isMaxScope ? selectedMaxLostIds : selectedRecycleIds
    const destValue = isMaxScope ? maxLostRecycleDest : recycleDestination
    const totalCount = isMaxScope
      ? report?.lostCycleReport?.maxLostPagination?.total || 0
      : report?.lostCycleReport?.pagination?.total || 0

    if (!applyAll && ids.length === 0) return
    const { recycleMethod, targetRepId, label } = parseRecycleDest(destValue)
    const countText = applyAll ? `ENTIRE list (${totalCount} leads)` : `${ids.length} selected lead(s)`
    if (
      !window.confirm(
        `${isMaxScope ? 'Admin Override Recycle' : 'Recycle'} ${countText} via ${label}?`
      )
    ) {
      return
    }
    setRecycling(true)
    try {
      const res = await api.bulkRecycleLeads({
        leadIds: applyAll ? [] : ids,
        applyToAll: applyAll,
        scope,
        force: isMaxScope,
        recycleMethod,
        targetRepId,
      })
      showNotify?.('success', res.message || `Recycled ${res.recycledCount} lead(s)`)
      if (isMaxScope) {
        setSelectedMaxLostIds([])
        setSelectAllMaxLost(false)
      } else {
        setSelectedRecycleIds([])
        setSelectAllRecyclable(false)
      }
      await loadReport()
      onRefreshParent?.()
    } catch (err) {
      showNotify?.('error', err.message || 'Bulk recycle failed')
    } finally {
      setRecycling(false)
    }
  }

  const handleRemoveMaxLostSingle = async lead => {
    if (!window.confirm(`Permanently remove "${lead.fullName}" from the CRM system?`)) return
    setRecycling(true)
    try {
      const res = await api.deleteLead(lead.id)
      showNotify?.('success', res.message || `Removed "${lead.fullName}" from system`)
      setSelectedMaxLostIds(prev => prev.filter(id => id !== lead.id))
      await loadReport()
      onRefreshParent?.()
    } catch (err) {
      showNotify?.('error', err.message || 'Failed to remove lead')
    } finally {
      setRecycling(false)
    }
  }

  const handleBulkRemoveMaxLost = async () => {
    const totalCount = report?.lostCycleReport?.maxLostPagination?.total || 0
    if (!selectAllMaxLost && selectedMaxLostIds.length === 0) return
    const countText = selectAllMaxLost
      ? `ENTIRE Max-Limit Lost list (${totalCount} leads)`
      : `${selectedMaxLostIds.length} selected max-limit lead(s)`
    if (!window.confirm(`Permanently REMOVE ${countText} from the CRM database? This cannot be undone.`)) {
      return
    }
    setRecycling(true)
    try {
      const res = await api.bulkDeleteLeads(
        selectAllMaxLost
          ? { applyToAll: true, scope: 'max_lost' }
          : { leadIds: selectedMaxLostIds }
      )
      showNotify?.('success', res.message || `Removed ${res.deletedCount} lead(s) from system`)
      setSelectedMaxLostIds([])
      setSelectAllMaxLost(false)
      await loadReport()
      onRefreshParent?.()
    } catch (err) {
      showNotify?.('error', err.message || 'Failed to remove leads')
    } finally {
      setRecycling(false)
    }
  }

  const totals = report?.totals || { totalLeads: 0, classifiedTotal: 0, hotCount: 0, warmCount: 0, coldCount: 0, unclassifiedCount: 0 }
  const heatSummary = report?.heatSummary || []
  const heatRows = report?.heatTableRows || []
  const heatPagination = report?.heatPagination || { page: 1, limit: heatLimit, total: heatRows.length, totalPages: 1 }
  const recyclePagination = report?.lostCycleReport?.pagination || { page: 1, limit: recycleLimit, total: 0, totalPages: 1 }
  const maxLostPagination = report?.lostCycleReport?.maxLostPagination || { page: 1, limit: maxLostLimit, total: 0, totalPages: 1 }

  // Donut chart percentages (SVG stroke-dasharray on radius 54 -> circumference ~339.29)
  const C = 2 * Math.PI * 54
  const classified = Math.max(1, totals.hotCount + totals.warmCount + totals.coldCount)
  const hotLen = ((totals.hotCount / classified) * C)
  const warmLen = ((totals.warmCount / classified) * C)
  const coldLen = ((totals.coldCount / classified) * C)

  return (
    <div>
      {/* Top Toolbar */}
      <div
        className="pool-action-bar"
        style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 16 }}
      >
        {forcedSubTab ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {onBack && (
              <button
                type="button"
                className="btn-pulse-secondary"
                onClick={onBack}
                style={{ fontSize: 12, padding: '6px 12px', display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                <span>&larr; All Reports</span>
              </button>
            )}
            <span style={{ fontSize: 14, fontWeight: 800, color: '#0f172a' }}>
              {forcedSubTab === 'heat'
                ? 'Hot / Warm / Cold Classification (Admin Only)'
                : forcedSubTab === 'groups'
                ? 'Group-Wise Performance Report'
                : forcedSubTab === 'lifecycle'
                ? '10-Status Lifecycle Funnel'
                : forcedSubTab === 'recycle'
                ? 'Lost Business & Recycle Queue'
                : forcedSubTab === 'finance'
                ? 'Business Value vs Collected (Program & Milestone)'
                : 'Counselor Performance Matrix'}
            </span>
          </div>
        ) : (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {[
            { id: 'heat', label: 'Hot / Warm / Cold (Admin Only)', Icon: Flame },
            { id: 'groups', label: `Group-Wise Report (${(report?.groupReport || []).length})`, Icon: Building2 },
            { id: 'lifecycle', label: '10-Status Lifecycle Funnel', Icon: BarChart3 },
            { id: 'recycle', label: `Lost Recycle Queue (${report?.lostCycleReport?.recyclableCount || 0})`, Icon: RotateCcw },
            { id: 'finance', label: 'Business Value vs Collected', Icon: IndianRupee },
            { id: 'counselors', label: 'Counselor Matrix', Icon: Users },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              style={{
                padding: '6px 12px',
                borderRadius: 6,
                border: subTab === id ? '1px solid #1b2b6b' : '1px solid #cbd5e1',
                background: subTab === id ? '#1b2b6b' : '#ffffff',
                color: subTab === id ? '#ffffff' : '#334155',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Icon size={14} />
              <span>{label}</span>
            </button>
          ))}
        </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ display: 'inline-flex', gap: 4, background: '#f1f5f9', padding: 3, borderRadius: 8 }}>
            {[
              { id: 'today', label: 'Today' },
              { id: 'current_month', label: 'Current Month' },
              { id: 'till_date', label: 'Till Now' },
              { id: 'custom', label: 'Custom Range' },
            ].map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPeriod(p.id)
                  setHeatPage(1)
                  if (p.id !== 'custom') {
                    setFromDate('')
                    setToDate('')
                  }
                }}
                style={{
                  padding: '4px 10px',
                  borderRadius: 6,
                  border: 'none',
                  background: period === p.id ? '#1b2b6b' : 'transparent',
                  color: period === p.id ? '#ffffff' : '#334155',
                  fontSize: 11.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
          {period === 'custom' && (
            <>
              <input
                type="date"
                value={fromDate}
                onChange={e => setFromDate(e.target.value)}
                title="From Date"
                style={{ padding: '4px 8px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1' }}
              />
              <input
                type="date"
                value={toDate}
                onChange={e => setToDate(e.target.value)}
                title="To Date"
                style={{ padding: '4px 8px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1' }}
              />
            </>
          )}
          <select
            value={repFilter}
            onChange={e => setRepFilter(e.target.value)}
            style={{ padding: '5px 8px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1' }}
          >
            <option value="All">All Counselors</option>
            {salesReps.map(r => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
          <button type="button" className="btn-pulse-secondary" onClick={loadReport} style={{ fontSize: 12, padding: '5px 10px' }}>
            <RefreshCw size={13} /> Refresh
          </button>
          {onOpenSettings && (
            <button type="button" className="btn-pulse" onClick={onOpenSettings} style={{ fontSize: 12, padding: '5px 10px' }}>
              <Settings size={13} /> Lifecycle &amp; Program Settings
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="data-loader-container">
          <div className="data-loader-spinner" />
          <div className="data-loader-text">Generating Admin Advanced Reports...</div>
        </div>
      ) : !report ? (
        <div style={{ padding: 36, textAlign: 'center', color: '#64748b' }}>No report data available.</div>
      ) : subTab === 'heat' ? (
        /* =====================================================
           SUB-TAB 1: ADMIN-ONLY HOT / WARM / COLD (VISUAL + TABLE)
           ===================================================== */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Visual Row: KPI Cards + SVG Donut & Category Breakdown */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, fontWeight: 800, color: '#b91c1c' }}>HOT LEADS</span>
                <Flame size={18} color="#dc2626" />
              </div>
              <div style={{ fontSize: 30, fontWeight: 800, color: '#991b1b', marginTop: 6 }}>{totals.hotCount}</div>
              <div style={{ fontSize: 11, color: '#7f1d1d', marginTop: 2 }}>
                Positive interest &amp; Business milestones ({totals.classifiedTotal > 0 ? Math.round((totals.hotCount / totals.classifiedTotal) * 100) : 0}% of classified)
              </div>
            </div>

            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, fontWeight: 800, color: '#b45309' }}>WARM LEADS</span>
                <Sun size={18} color="#d97706" />
              </div>
              <div style={{ fontSize: 30, fontWeight: 800, color: '#92400e', marginTop: 6 }}>{totals.warmCount}</div>
              <div style={{ fontSize: 11, color: '#78350f', marginTop: 2 }}>
                Moderate / follow-up &amp; decision support ({totals.classifiedTotal > 0 ? Math.round((totals.warmCount / totals.classifiedTotal) * 100) : 0}% of classified)
              </div>
            </div>

            <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 10, padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, fontWeight: 800, color: '#1d4ed8' }}>COLD LEADS</span>
                <Snowflake size={18} color="#2563eb" />
              </div>
              <div style={{ fontSize: 30, fontWeight: 800, color: '#1e40af', marginTop: 6 }}>{totals.coldCount}</div>
              <div style={{ fontSize: 11, color: '#1e3a8a', marginTop: 2 }}>
                Low/delayed, Non-Connect, Non-Prospect &amp; Lost ({totals.classifiedTotal > 0 ? Math.round((totals.coldCount / totals.classifiedTotal) * 100) : 0}% of classified)
              </div>
            </div>

            <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 10, padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, fontWeight: 800, color: '#475569' }}>UNCLASSIFIED (NEW)</span>
                <Layers size={18} color="#64748b" />
              </div>
              <div style={{ fontSize: 30, fontWeight: 800, color: '#334155', marginTop: 6 }}>{totals.unclassifiedCount}</div>
              <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                Awaiting first category selection ({totals.totalLeads} total leads)
              </div>
            </div>
          </div>

          {/* Visual Donut + Category Breakdown */}
          <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: 16 }} className="template-card-grid">
            <div className="template-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ fontWeight: 700, fontSize: 13, color: '#0f172a', marginBottom: 12 }}>
                Hot / Warm / Cold Share
              </div>
              <svg width="150" height="150" viewBox="0 0 140 140">
                <circle cx="70" cy="70" r="54" fill="none" stroke="#e2e8f0" strokeWidth="18" />
                {totals.classifiedTotal > 0 && (
                  <>
                    <circle
                      cx="70" cy="70" r="54" fill="none" stroke="#ef4444" strokeWidth="18"
                      strokeDasharray={`${hotLen} ${C - hotLen}`}
                      strokeDashoffset={C * 0.25}
                    />
                    <circle
                      cx="70" cy="70" r="54" fill="none" stroke="#f59e0b" strokeWidth="18"
                      strokeDasharray={`${warmLen} ${C - warmLen}`}
                      strokeDashoffset={C * 0.25 - hotLen}
                    />
                    <circle
                      cx="70" cy="70" r="54" fill="none" stroke="#3b82f6" strokeWidth="18"
                      strokeDasharray={`${coldLen} ${C - coldLen}`}
                      strokeDashoffset={C * 0.25 - hotLen - warmLen}
                    />
                  </>
                )}
                <text x="70" y="66" textAnchor="middle" fontSize="20" fontWeight="800" fill="#0f172a">
                  {totals.classifiedTotal}
                </text>
                <text x="70" y="83" textAnchor="middle" fontSize="10" fontWeight="600" fill="#64748b">
                  Classified
                </text>
              </svg>
              <div style={{ display: 'flex', gap: 10, marginTop: 10, fontSize: 11, fontWeight: 700 }}>
                <span style={{ color: '#dc2626' }}>● HOT ({totals.hotCount})</span>
                <span style={{ color: '#d97706' }}>● WARM ({totals.warmCount})</span>
                <span style={{ color: '#2563eb' }}>● COLD ({totals.coldCount})</span>
              </div>
            </div>

            <div className="template-card" style={{ padding: 18 }}>
              <div style={{ fontWeight: 700, fontSize: 13, color: '#0f172a', marginBottom: 12 }}>
                Category-Level Breakdown inside Hot / Warm / Cold
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {heatSummary.filter(h => h.tier !== 'UNCLASSIFIED').map(h => (
                  <div key={h.tier}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
                      <span style={{ color: h.color }}>{h.label}</span>
                      <span>{h.count} ({h.percentageOfClassified}%)</span>
                    </div>
                    <div style={{ height: 10, background: '#f1f5f9', borderRadius: 6, overflow: 'hidden', marginBottom: 6 }}>
                      <div style={{ width: `${h.percentageOfClassified}%`, height: '100%', background: h.color, borderRadius: 6 }} />
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {h.categoryBreakdown.length === 0 ? (
                        <span style={{ fontSize: 11, color: '#94a3b8' }}>No leads yet</span>
                      ) : (
                        h.categoryBreakdown.slice(0, 6).map(cb => (
                          <span
                            key={cb.category}
                            style={{
                              fontSize: 11,
                              padding: '2px 8px',
                              borderRadius: 12,
                              background: h.bg,
                              color: h.color,
                              fontWeight: 600,
                            }}
                          >
                            {cb.category}: {cb.count}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Hot / Warm / Cold Filterable Table */}
          <div className="template-card">
            <div className="template-card-header" style={{ flexWrap: 'wrap', gap: 10 }}>
              <h3>Hot / Warm / Cold Leads Table (Admin-Only View)</h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                {['All', 'HOT', 'WARM', 'COLD', 'UNCLASSIFIED'].map(t => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setHeatFilter(t)
                      setHeatPage(1)
                    }}
                    style={{
                      padding: '4px 10px',
                      borderRadius: 16,
                      fontSize: 11,
                      fontWeight: 700,
                      border: '1px solid #cbd5e1',
                      cursor: 'pointer',
                      background: heatFilter === t ? '#1b2b6b' : '#fff',
                      color: heatFilter === t ? '#fff' : '#334155',
                    }}
                  >
                    {t}
                  </button>
                ))}
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '3px 8px', borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}>
                  <Search size={13} color="#64748b" />
                  <input
                    type="text"
                    value={search}
                    onChange={e => {
                      setSearch(e.target.value)
                      setHeatPage(1)
                    }}
                    placeholder="Search name, ID, phone, email..."
                    style={{ border: 'none', outline: 'none', fontSize: 12, width: 195 }}
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearch('')
                        setHeatPage(1)
                      }}
                      style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#64748b', display: 'inline-flex', padding: 0 }}
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  className="btn-pulse-secondary"
                  style={{ fontSize: 11, padding: '4px 10px' }}
                  onClick={() =>
                    downloadCsv(
                      `hot-warm-cold-report-${new Date().toISOString().slice(0, 10)}.csv`,
                      ['Candidate', 'Phone', 'Email', 'Course Enquired', 'Heat Tier', 'Lead Status', 'Selected Category', 'Counselor', 'Cycle', 'Steps', 'Program', 'Course Fees', 'Paid Amount'],
                      heatRows.map(r => [
                        r.fullName, r.phone, r.email || '',
                        [r.courseProgram, r.courseVariant].filter(Boolean).join(' - '),
                        r.heatTier, r.leadStatus, r.selectedCategoryLabel,
                        r.assignedRepName, r.cycleNumber, r.stepsCount, r.businessProgramName,
                        r.courseFees ?? '', r.paidAmount ?? '',
                      ])
                    )
                  }
                >
                  <Download size={12} /> Export CSV
                </button>
              </div>
            </div>
            <div className="template-card-body" style={{ padding: 0 }}>
              <div className="leads-table-container">
                <table className="leads-table">
                  <thead>
                    <tr>
                      <th>Candidate</th>
                      <th>Course Enquired</th>
                      <th>Heat Tier</th>
                      <th>System Status</th>
                      <th>Selected Category</th>
                      <th>Counselor</th>
                      <th>Cycle / Steps</th>
                      <th>Business Value / Paid</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {heatRows.length === 0 ? (
                      <tr>
                        <td colSpan={9} style={{ textAlign: 'center', padding: 30, color: '#64748b' }}>
                          No leads match this Hot/Warm/Cold filter.
                        </td>
                      </tr>
                    ) : (
                      heatRows.map(row => {
                        const hb = getHeatBadgeStyle(row.heatTier)
                        const sb = getStatusBadgeStyle(row.leadStatus)
                        return (
                          <tr key={row.id}>
                            <td>
                              <div style={{ fontWeight: 700, color: '#0f172a' }}>{row.fullName}</div>
                              <div style={{ fontSize: 11, color: '#64748b' }}>{row.phone}</div>
                              <div style={{ fontSize: 10, color: '#94a3b8' }}>
                                {row.email ? `${row.email} • ` : ''}
                                <span style={{ fontFamily: 'monospace' }}>
                                  #{row.metaLeadId ? row.metaLeadId.slice(-6) : row.id?.slice(-6)}
                                </span>
                              </div>
                            </td>
                            <td>
                              <div style={{ fontSize: 12, fontWeight: 600, color: '#0369a1' }}>
                                {row.courseProgram || row.businessProgramName || 'Not Specified'}
                              </div>
                              {row.courseVariant && (
                                <div style={{ fontSize: 11, color: '#64748b' }}>{row.courseVariant}</div>
                              )}
                            </td>
                            <td>
                              <span style={{ fontSize: 11, fontWeight: 800, padding: '3px 9px', borderRadius: 12, background: hb.bg, color: hb.color, border: `1px solid ${hb.border}` }}>
                                {hb.label}
                              </span>
                            </td>
                            <td>
                              <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 12, background: sb.bg, color: sb.color, border: `1px solid ${sb.border}` }}>
                                {row.leadStatus}
                              </span>
                              {row.isCycleEnded && (
                                <div style={{ fontSize: 10, color: '#475569', fontWeight: 700, marginTop: 2 }}>End of Cycle</div>
                              )}
                            </td>
                            <td style={{ fontSize: 12, color: '#334155' }}>
                              {row.selectedCategoryLabel}
                              {row.lostReason && <div style={{ fontSize: 11, color: '#991b1b' }}>Reason: {row.lostReason}</div>}
                            </td>
                            <td style={{ fontSize: 12, fontWeight: 600 }}>{row.assignedRepName}</td>
                            <td style={{ fontSize: 12 }}>
                              <div>Cycle #{row.cycleNumber}</div>
                              <div style={{ fontSize: 11, color: '#64748b' }}>{row.stepsCount} step(s)</div>
                            </td>
                            <td style={{ fontSize: 12 }}>
                              {row.businessProgramName ? (
                                <>
                                  <div style={{ fontWeight: 600 }}>{row.businessProgramName}</div>
                                  <div style={{ fontSize: 11, color: '#047857' }}>
                                    Fees: {formatINR(row.courseFees)} • Paid: {formatINR(row.paidAmount)}
                                  </div>
                                </>
                              ) : (
                                <span style={{ color: '#94a3b8' }}>—</span>
                              )}
                            </td>
                            <td>
                              <button
                                type="button"
                                className="btn-action-sm"
                                onClick={() => onInspectLeadById?.(row.id)}
                                style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                              >
                                <History size={12} /> Steps
                              </button>
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
              <div className="pagination-container">
                <div>
                  Showing{' '}
                  <strong>
                    {heatPagination.total === 0 ? 0 : (heatPagination.page - 1) * heatPagination.limit + 1} -{' '}
                    {Math.min(heatPagination.page * heatPagination.limit, heatPagination.total)}
                  </strong>{' '}
                  of <strong>{heatPagination.total}</strong> leads (Page {heatPagination.page} of {heatPagination.totalPages})
                </div>
                <div className="pagination-controls">
                  <button
                    type="button"
                    className="btn-pagination"
                    disabled={heatPagination.page <= 1 || loading}
                    onClick={() => setHeatPage(p => Math.max(1, p - 1))}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="btn-pagination"
                    disabled={heatPagination.page >= heatPagination.totalPages || loading}
                    onClick={() => setHeatPage(p => Math.min(heatPagination.totalPages, p + 1))}
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : subTab === 'groups' ? (
        /* =====================================================
           SUB-TAB 1B: GROUP-WISE REPORT (COUNSELOR GROUPS)
           ===================================================== */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
            {(report.groupReport || []).map(g => (
              <div key={g.id} className="template-card" style={{ padding: 16, borderTop: `3px solid ${g.isSystemBucket ? '#64748b' : '#1b2b6b'}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div style={{ fontWeight: 800, fontSize: 14, color: '#0f172a' }}>{g.groupName}</div>
                  <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 12, background: '#eff6ff', color: '#1d4ed8' }}>
                    {g.totalLeads} Leads
                  </span>
                </div>
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>
                  Manager: <strong>{g.managerName}</strong> {!g.isSystemBucket && `• ${g.memberCount} Member(s)`}
                </div>
                <div style={{ display: 'flex', gap: 10, marginTop: 10, fontSize: 11, fontWeight: 700 }}>
                  <span style={{ color: '#dc2626' }}>HOT: {g.hot}</span>
                  <span style={{ color: '#d97706' }}>WARM: {g.warm}</span>
                  <span style={{ color: '#2563eb' }}>COLD: {g.cold}</span>
                </div>
                <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid #e2e8f0', fontSize: 11, display: 'flex', justifyContent: 'space-between' }}>
                  <span>Fees: <strong>{formatINR(g.businessValue)}</strong></span>
                  <span style={{ color: '#059669' }}>Paid: <strong>{formatINR(g.paidCollection)}</strong></span>
                </div>
              </div>
            ))}
          </div>

          <div className="template-card">
            <div className="template-card-header">
              <h3>Group-Wise Performance, Heat Split &amp; Revenue Table</h3>
              <button
                type="button"
                className="btn-pulse-secondary"
                style={{ fontSize: 11, padding: '4px 10px' }}
                onClick={() =>
                  downloadCsv(
                    `group-wise-report-${new Date().toISOString().slice(0, 10)}.csv`,
                    ['Group', 'Manager', 'Members', 'Total Leads', 'HOT', 'WARM', 'COLD', 'Non-Connect', 'Non-Prospect', 'Lost', 'Qualified', 'Converted', 'Onboarded', 'Steps', 'Course Fees', 'Paid Collection', 'Pending Balance', 'Conversion %'],
                    (report.groupReport || []).map(g => [
                      g.groupName, g.managerName, g.memberCount, g.totalLeads,
                      g.hot, g.warm, g.cold, g.nonConnect, g.nonProspect, g.lost,
                      g.qualified, g.converted, g.onboarded, g.totalSteps,
                      g.businessValue, g.paidCollection, g.pendingBalance, `${g.conversionRate}%`,
                    ])
                  )
                }
              >
                <Download size={12} /> Export CSV
              </button>
            </div>
            <div className="template-card-body" style={{ padding: 0 }}>
              <div className="leads-table-container">
                <table className="leads-table">
                  <thead>
                    <tr>
                      <th>Group Name</th>
                      <th>Manager / Size</th>
                      <th>Leads</th>
                      <th style={{ color: '#dc2626' }}>HOT</th>
                      <th style={{ color: '#d97706' }}>WARM</th>
                      <th style={{ color: '#2563eb' }}>COLD</th>
                      <th>Non-Conn / Non-Pros / Lost</th>
                      <th>Qual / Conv / Onb</th>
                      <th>Steps</th>
                      <th>Course Fees / Paid</th>
                      <th>Conv %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(report.groupReport || []).length === 0 ? (
                      <tr>
                        <td colSpan={11} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>
                          No counselor groups or leads found for this period.
                        </td>
                      </tr>
                    ) : (
                      report.groupReport.map(g => {
                        const baseParams = {
                          period,
                          fromDate: period === 'custom' ? fromDate : '',
                          toDate: period === 'custom' ? toDate : '',
                          ...(g.isSystemBucket ? {} : { groupId: g.id }),
                        }
                        return (
                          <tr key={g.id}>
                            <td style={{ fontWeight: 700, color: '#0f172a' }}>{g.groupName}</td>
                            <td style={{ fontSize: 12 }}>
                              <div>{g.managerName}</div>
                              {!g.isSystemBucket && <div style={{ fontSize: 11, color: '#64748b' }}>{g.memberCount} counselor(s)</div>}
                            </td>
                            <td
                              style={{ fontWeight: 700, cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                              onClick={() => setDrilldownReq({ title: `${g.groupName} — All Leads`, params: baseParams })}
                            >
                              {g.totalLeads}
                            </td>
                            <td
                              style={{ fontWeight: 700, color: '#dc2626', cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                              onClick={() => setDrilldownReq({ title: `${g.groupName} — HOT Leads`, params: { ...baseParams, leadStatus: 'HOT' } })}
                            >
                              {g.hot}
                            </td>
                            <td
                              style={{ fontWeight: 700, color: '#d97706', cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                              onClick={() => setDrilldownReq({ title: `${g.groupName} — WARM Leads`, params: { ...baseParams, leadStatus: 'WARM' } })}
                            >
                              {g.warm}
                            </td>
                            <td
                              style={{ fontWeight: 700, color: '#2563eb', cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                              onClick={() => setDrilldownReq({ title: `${g.groupName} — COLD Leads`, params: { ...baseParams, leadStatus: 'COLD' } })}
                            >
                              {g.cold}
                            </td>
                            <td style={{ fontSize: 12 }}>
                              <span
                                style={{ cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                                onClick={() => setDrilldownReq({ title: `${g.groupName} — NON-CONNECT Leads`, params: { ...baseParams, leadStatus: 'NON-CONNECT' } })}
                              >
                                {g.nonConnect}
                              </span>{' / '}
                              <span
                                style={{ cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                                onClick={() => setDrilldownReq({ title: `${g.groupName} — NON PROSPECT Leads`, params: { ...baseParams, leadStatus: 'NON PROSPECT' } })}
                              >
                                {g.nonProspect}
                              </span>{' / '}
                              <span
                                style={{ cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                                onClick={() => setDrilldownReq({ title: `${g.groupName} — LOST Leads`, params: { ...baseParams, leadStatus: 'LOST' } })}
                              >
                                {g.lost}
                              </span>
                            </td>
                            <td style={{ fontSize: 12, fontWeight: 700, color: '#047857' }}>
                              <span
                                style={{ cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                                onClick={() => setDrilldownReq({ title: `${g.groupName} — Qualified Business`, showFinancials: true, params: { ...baseParams, leadStatus: 'QUALIFIED BUSINESS' } })}
                              >
                                {g.qualified}
                              </span>{' / '}
                              <span
                                style={{ cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                                onClick={() => setDrilldownReq({ title: `${g.groupName} — Converted Business`, showFinancials: true, params: { ...baseParams, leadStatus: 'CONVERTED BUSINESS' } })}
                              >
                                {g.converted}
                              </span>{' / '}
                              <span
                                style={{ cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                                onClick={() => setDrilldownReq({ title: `${g.groupName} — Onboarded Business`, showFinancials: true, params: { ...baseParams, leadStatus: 'ONBOARDED BUSINESS' } })}
                              >
                                {g.onboarded}
                              </span>
                            </td>
                            <td>{g.totalSteps}</td>
                            <td
                              style={{ fontSize: 12, cursor: 'pointer' }}
                              onClick={() => setDrilldownReq({ title: `${g.groupName} — Business & Revenue Leads`, showFinancials: true, params: { ...baseParams, bucket: 'business_value' } })}
                            >
                              <div style={{ textDecoration: 'underline', textUnderlineOffset: 2 }}><strong>{formatINR(g.businessValue)}</strong></div>
                              <div style={{ fontSize: 11, color: '#059669' }}>Paid: {formatINR(g.paidCollection)}</div>
                            </td>
                            <td style={{ fontWeight: 700, color: '#1b2b6b' }}>{g.conversionRate}%</td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : subTab === 'lifecycle' ? (
        /* =====================================================
           SUB-TAB 2: 10-STATUS LIFECYCLE FUNNEL
           ===================================================== */
        <div className="template-card">
          <div className="template-card-header">
            <h3>10-Status Lead Lifecycle Funnel</h3>
            <span className="header-badge">
              Active: {totals.activeCycleCount} • End of Cycle: {totals.cycleEndedCount}
            </span>
          </div>
          <div className="template-card-body">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {(report.lifecycleFunnel || []).map(item => {
                const sb = getStatusBadgeStyle(item.status)
                const isEnd = ['NON PROSPECT', 'CONVERTED BUSINESS', 'ONBOARDED BUSINESS'].includes(item.status)
                return (
                  <div key={item.status} style={{ display: 'grid', gridTemplateColumns: '220px 1fr 110px', alignItems: 'center', gap: 12 }}>
                    <div>
                      <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 9px', borderRadius: 12, background: sb.bg, color: sb.color, border: `1px solid ${sb.border}` }}>
                        {item.status}
                      </span>
                      {isEnd && <span style={{ fontSize: 10, color: '#64748b', marginLeft: 6 }}>(End)</span>}
                    </div>
                    <div style={{ height: 14, background: '#f1f5f9', borderRadius: 7, overflow: 'hidden' }}>
                      <div style={{ width: `${item.percentage}%`, height: '100%', background: sb.color, borderRadius: 7 }} />
                    </div>
                    <div style={{ textAlign: 'right', fontSize: 12, fontWeight: 700 }}>
                      {item.count} ({item.percentage}%)
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      ) : subTab === 'recycle' ? (
        /* =====================================================
           SUB-TAB 3: LOST RECYCLE QUEUE & ANALYTICS
           ===================================================== */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
            <div className="template-card" style={{ padding: 16 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#0369a1' }}>RECYCLABLE LOST LEADS</div>
              <div style={{ fontSize: 28, fontWeight: 800, color: '#0284c7', marginTop: 4 }}>
                {report.lostCycleReport?.recyclableCount || 0}
              </div>
              <div style={{ fontSize: 11, color: '#64748b' }}>
                Under max limit ({report.lostCycleReport?.maxLostCycles} cycles) • Mode: <strong>{report.policy?.lostRecycleMode === 'auto_pool' ? 'Auto Pool' : 'Manual Admin'}</strong>
              </div>
            </div>
            <div className="template-card" style={{ padding: 16 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#991b1b' }}>PERMANENTLY CLOSED (MAX LOST)</div>
              <div style={{ fontSize: 28, fontWeight: 800, color: '#dc2626', marginTop: 4 }}>
                {report.lostCycleReport?.permanentlyLostCount || 0}
              </div>
              <div style={{ fontSize: 11, color: '#64748b' }}>Reached max Lost cycles (End of Cycle)</div>
            </div>
            <div className="template-card" style={{ padding: 16 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#047857' }}>RECOVERED AFTER RECYCLE</div>
              <div style={{ fontSize: 28, fontWeight: 800, color: '#059669', marginTop: 4 }}>
                {report.lostCycleReport?.recoveredFromLostCount || 0}
              </div>
              <div style={{ fontSize: 11, color: '#64748b' }}>Previously LOST, now active/converted</div>
            </div>
          </div>

          {/* Lost Reasons */}
          {report.lostCycleReport?.lostReasons?.length > 0 && (
            <div className="template-card" style={{ padding: 16 }}>
              <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 10 }}>Lost Reason Breakdown</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {report.lostCycleReport.lostReasons.map(lr => (
                  <span key={lr.reason} style={{ fontSize: 12, padding: '4px 10px', borderRadius: 14, background: '#fef2f2', color: '#991b1b', fontWeight: 600 }}>
                    {lr.reason}: {lr.count}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Search Bar across Lost Business Tables */}
          <div
            className="template-card"
            style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 10 }}
          >
            <Search size={15} color="#64748b" />
            <input
              type="text"
              value={lostSearch}
              onChange={e => {
                setLostSearch(e.target.value)
                setRecyclePage(1)
                setMaxLostPage(1)
              }}
              placeholder="Search lost leads by name, ID, phone number, email, or reason..."
              style={{ border: 'none', outline: 'none', width: '100%', fontSize: 13, background: 'transparent' }}
            />
            {lostSearch && (
              <button
                type="button"
                onClick={() => {
                  setLostSearch('')
                  setRecyclePage(1)
                  setMaxLostPage(1)
                }}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#64748b', display: 'inline-flex', padding: 0 }}
                title="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* TABLE 1: RECYCLABLE LOST BUSINESS (BELOW THRESHOLD) */}
          <div className="template-card">
            <div className="template-card-header" style={{ flexWrap: 'wrap', gap: 8 }}>
              <div>
                <h3 style={{ margin: 0 }}>
                  Table 1: Lost Business — Recyclable (Below Max Limit: &lt; {report.lostCycleReport?.maxLostCycles} Cycles)
                </h3>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <select
                  value={recycleDestination}
                  onChange={e => setRecycleDestination(e.target.value)}
                  style={{ padding: '5px 8px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1', fontWeight: 600 }}
                >
                  <option value="round-robin">Recycle via: Auto Round-Robin</option>
                  <option value="pool">Recycle to: System Pool (Unassigned)</option>
                  {salesReps.map(r => (
                    <option key={r.id} value={r.id}>Recycle to Counselor: {r.name}</option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn-pulse"
                  disabled={(!selectAllRecyclable && selectedRecycleIds.length === 0) || recycling}
                  onClick={() => handleBulkRecycle('recyclable')}
                  style={{
                    fontSize: 12,
                    padding: '5px 12px',
                    opacity: !selectAllRecyclable && selectedRecycleIds.length === 0 ? 0.5 : 1,
                  }}
                >
                  <RotateCcw size={13} />{' '}
                  {selectAllRecyclable
                    ? `Recycle Entire List (${recyclePagination.total})`
                    : `Recycle Selected (${selectedRecycleIds.length})`}
                </button>
              </div>
            </div>
            {recyclePagination.total > 0 && (
              <div
                style={{
                  padding: '8px 16px',
                  background: selectAllRecyclable ? '#eff6ff' : '#f8fafc',
                  borderBottom: '1px solid #e2e8f0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: 12,
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <span>
                  {selectAllRecyclable ? (
                    <strong>All {recyclePagination.total} recyclable Lost leads across all pages are selected.</strong>
                  ) : (
                    <span>
                      Selected <strong>{selectedRecycleIds.length}</strong> on this page (Total in list: {recyclePagination.total})
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (selectAllRecyclable) {
                      setSelectAllRecyclable(false)
                      setSelectedRecycleIds([])
                    } else {
                      setSelectAllRecyclable(true)
                      setSelectedRecycleIds((report.lostCycleReport?.recyclableLeads || []).map(l => l.id))
                    }
                  }}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#0284c7',
                    fontWeight: 700,
                    cursor: 'pointer',
                    fontSize: 12,
                  }}
                >
                  {selectAllRecyclable
                    ? 'Clear Entire-List Selection'
                    : `Select Entire List (${recyclePagination.total} Leads)`}
                </button>
              </div>
            )}
            <div className="template-card-body" style={{ padding: 0 }}>
              <div className="leads-table-container">
                <table className="leads-table">
                  <thead>
                    <tr>
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={
                            selectAllRecyclable ||
                            ((report.lostCycleReport?.recyclableLeads?.length || 0) > 0 &&
                              report.lostCycleReport.recyclableLeads.every(l => selectedRecycleIds.includes(l.id)))
                          }
                          onChange={e => {
                            setSelectAllRecyclable(false)
                            if (e.target.checked) {
                              setSelectedRecycleIds(report.lostCycleReport.recyclableLeads.map(l => l.id))
                            } else {
                              setSelectedRecycleIds([])
                            }
                          }}
                        />
                      </th>
                      <th>Candidate</th>
                      <th>Course Enquired</th>
                      <th>Lost Reason</th>
                      <th>Lost Cycle</th>
                      <th>Last Counselor</th>
                      <th>Steps</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(report.lostCycleReport?.recyclableLeads || []).length === 0 ? (
                      <tr>
                        <td colSpan={8} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>
                          No recyclable LOST leads waiting below threshold.
                        </td>
                      </tr>
                    ) : (
                      report.lostCycleReport.recyclableLeads.map(l => (
                        <tr key={l.id}>
                          <td>
                            <input
                              type="checkbox"
                              checked={selectAllRecyclable || selectedRecycleIds.includes(l.id)}
                              onChange={() => {
                                setSelectAllRecyclable(false)
                                setSelectedRecycleIds(prev =>
                                  prev.includes(l.id) ? prev.filter(id => id !== l.id) : [...prev, l.id]
                                )
                              }}
                            />
                          </td>
                          <td>
                            <div style={{ fontWeight: 700 }}>{l.fullName}</div>
                            <div style={{ fontSize: 11, color: '#64748b' }}>{l.phone}</div>
                            <div style={{ fontSize: 10, color: '#94a3b8' }}>
                              {l.email ? `${l.email} • ` : ''}
                              <span style={{ fontFamily: 'monospace' }}>
                                #{l.metaLeadId ? l.metaLeadId.slice(-6) : l.id?.slice(-6)}
                              </span>
                            </div>
                          </td>
                          <td>
                            <div style={{ fontSize: 12, fontWeight: 600, color: '#0369a1' }}>
                              {l.courseProgram || 'Not Specified'}
                            </div>
                            {l.courseVariant && (
                              <div style={{ fontSize: 11, color: '#64748b' }}>{l.courseVariant}</div>
                            )}
                          </td>
                          <td style={{ fontSize: 12, color: '#991b1b', fontWeight: 600 }}>{l.lostReason}</td>
                          <td style={{ fontSize: 12, fontWeight: 700 }}>
                            {l.lostCycleCount} / {l.maxLostCycles}
                          </td>
                          <td style={{ fontSize: 12 }}>{l.lastLostBy?.repName || l.assignedTo?.repName || 'Unassigned'}</td>
                          <td style={{ fontSize: 12 }}>{l.stepsCount}</td>
                          <td>
                            <button
                              type="button"
                              className="btn-pulse"
                              disabled={recycling}
                              onClick={() => handleRecycleSingle(l, recycleDestination, false)}
                              style={{ fontSize: 11, padding: '4px 10px' }}
                            >
                              <RotateCcw size={12} /> Recycle
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <div className="pagination-container">
                <div>
                  Showing{' '}
                  <strong>
                    {recyclePagination.total === 0 ? 0 : (recyclePagination.page - 1) * recyclePagination.limit + 1} -{' '}
                    {Math.min(recyclePagination.page * recyclePagination.limit, recyclePagination.total)}
                  </strong>{' '}
                  of <strong>{recyclePagination.total}</strong> recyclable leads (Page {recyclePagination.page} of {recyclePagination.totalPages})
                </div>
                <div className="pagination-controls">
                  <button
                    type="button"
                    className="btn-pagination"
                    disabled={recyclePagination.page <= 1 || loading}
                    onClick={() => setRecyclePage(p => Math.max(1, p - 1))}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="btn-pagination"
                    disabled={recyclePagination.page >= recyclePagination.totalPages || loading}
                    onClick={() => setRecyclePage(p => Math.min(recyclePagination.totalPages, p + 1))}
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* TABLE 2: MAX-LIMIT REACHED LOST BUSINESS (SEPARATE TABLE WITH REMOVE + MANUAL OVERRIDE RECYCLE) */}
          <div className="template-card" style={{ borderTop: '3px solid #991b1b' }}>
            <div className="template-card-header" style={{ flexWrap: 'wrap', gap: 8 }}>
              <h3 style={{ margin: 0, color: '#991b1b' }}>
                Table 2: Max-Limit Lost Business (&ge; {report.lostCycleReport?.maxLostCycles} Cycles Reached)
              </h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <select
                  value={maxLostRecycleDest}
                  onChange={e => setMaxLostRecycleDest(e.target.value)}
                  style={{ padding: '5px 8px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1', fontWeight: 600 }}
                >
                  <option value="round-robin">Override Recycle via: Auto Round-Robin</option>
                  <option value="pool">Override Recycle to: System Pool</option>
                  {salesReps.map(r => (
                    <option key={r.id} value={r.id}>Override Recycle to: {r.name}</option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn-pulse"
                  disabled={(!selectAllMaxLost && selectedMaxLostIds.length === 0) || recycling}
                  onClick={() => handleBulkRecycle('max_lost')}
                  style={{
                    fontSize: 12,
                    padding: '5px 12px',
                    opacity: !selectAllMaxLost && selectedMaxLostIds.length === 0 ? 0.5 : 1,
                  }}
                >
                  <RotateCcw size={13} />{' '}
                  {selectAllMaxLost
                    ? `Override Recycle All (${maxLostPagination.total})`
                    : `Manual Recycle (${selectedMaxLostIds.length})`}
                </button>
                <button
                  type="button"
                  className="btn-pulse-danger"
                  disabled={(!selectAllMaxLost && selectedMaxLostIds.length === 0) || recycling}
                  onClick={handleBulkRemoveMaxLost}
                  style={{
                    fontSize: 12,
                    padding: '5px 12px',
                    opacity: !selectAllMaxLost && selectedMaxLostIds.length === 0 ? 0.5 : 1,
                  }}
                >
                  <Trash2 size={13} />{' '}
                  {selectAllMaxLost
                    ? `Remove Entire List (${maxLostPagination.total})`
                    : `Remove Selected (${selectedMaxLostIds.length})`}
                </button>
              </div>
            </div>
            {maxLostPagination.total > 0 && (
              <div
                style={{
                  padding: '8px 16px',
                  background: selectAllMaxLost ? '#fef2f2' : '#f8fafc',
                  borderBottom: '1px solid #e2e8f0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: 12,
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <span>
                  {selectAllMaxLost ? (
                    <strong style={{ color: '#991b1b' }}>
                      All {maxLostPagination.total} max-limit Lost leads across all pages are selected.
                    </strong>
                  ) : (
                    <span>
                      Selected <strong>{selectedMaxLostIds.length}</strong> on this page (Total at/above limit: {maxLostPagination.total})
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (selectAllMaxLost) {
                      setSelectAllMaxLost(false)
                      setSelectedMaxLostIds([])
                    } else {
                      setSelectAllMaxLost(true)
                      setSelectedMaxLostIds((report.lostCycleReport?.maxLostLeads || []).map(l => l.id))
                    }
                  }}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#dc2626',
                    fontWeight: 700,
                    cursor: 'pointer',
                    fontSize: 12,
                  }}
                >
                  {selectAllMaxLost
                    ? 'Clear Entire-List Selection'
                    : `Select Entire List (${maxLostPagination.total} Leads)`}
                </button>
              </div>
            )}
            <div className="template-card-body" style={{ padding: 0 }}>
              <div className="leads-table-container">
                <table className="leads-table">
                  <thead>
                    <tr>
                      <th style={{ width: 38 }}>
                        <input
                          type="checkbox"
                          checked={
                            selectAllMaxLost ||
                            ((report.lostCycleReport?.maxLostLeads?.length || 0) > 0 &&
                              report.lostCycleReport.maxLostLeads.every(l => selectedMaxLostIds.includes(l.id)))
                          }
                          onChange={e => {
                            setSelectAllMaxLost(false)
                            if (e.target.checked) {
                              setSelectedMaxLostIds(report.lostCycleReport.maxLostLeads.map(l => l.id))
                            } else {
                              setSelectedMaxLostIds([])
                            }
                          }}
                        />
                      </th>
                      <th>Candidate</th>
                      <th>Course Enquired</th>
                      <th>Lost Reason</th>
                      <th>Lost Cycles</th>
                      <th>Last Counselor</th>
                      <th>Steps</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(report.lostCycleReport?.maxLostLeads || []).length === 0 ? (
                      <tr>
                        <td colSpan={8} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>
                          No leads have reached the maximum Lost cycle limit yet.
                        </td>
                      </tr>
                    ) : (
                      report.lostCycleReport.maxLostLeads.map(l => (
                        <tr key={l.id}>
                          <td>
                            <input
                              type="checkbox"
                              checked={selectAllMaxLost || selectedMaxLostIds.includes(l.id)}
                              onChange={() => {
                                setSelectAllMaxLost(false)
                                setSelectedMaxLostIds(prev =>
                                  prev.includes(l.id) ? prev.filter(id => id !== l.id) : [...prev, l.id]
                                )
                              }}
                            />
                          </td>
                          <td>
                            <div style={{ fontWeight: 700 }}>{l.fullName}</div>
                            <div style={{ fontSize: 11, color: '#64748b' }}>{l.phone}</div>
                            <div style={{ fontSize: 10, color: '#94a3b8' }}>
                              {l.email ? `${l.email} • ` : ''}
                              <span style={{ fontFamily: 'monospace' }}>
                                #{l.metaLeadId ? l.metaLeadId.slice(-6) : l.id?.slice(-6)}
                              </span>
                            </div>
                          </td>
                          <td>
                            <div style={{ fontSize: 12, fontWeight: 600, color: '#0369a1' }}>
                              {l.courseProgram || 'Not Specified'}
                            </div>
                            {l.courseVariant && (
                              <div style={{ fontSize: 11, color: '#64748b' }}>{l.courseVariant}</div>
                            )}
                          </td>
                          <td style={{ fontSize: 12, color: '#991b1b', fontWeight: 600 }}>{l.lostReason}</td>
                          <td style={{ fontSize: 12, fontWeight: 800, color: '#dc2626' }}>
                            {l.lostCycleCount} / {l.maxLostCycles} (Max)
                          </td>
                          <td style={{ fontSize: 12 }}>{l.lastLostBy?.repName || l.assignedTo?.repName || 'Unassigned'}</td>
                          <td style={{ fontSize: 12 }}>{l.stepsCount}</td>
                          <td>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                className="btn-pulse"
                                disabled={recycling}
                                onClick={() => handleRecycleSingle(l, maxLostRecycleDest, true)}
                                style={{ fontSize: 11, padding: '4px 9px' }}
                                title="Admin override: manually recycle despite max limit"
                              >
                                <RotateCcw size={12} /> Manual Recycle
                              </button>
                              <button
                                type="button"
                                className="btn-pulse-danger"
                                disabled={recycling}
                                onClick={() => handleRemoveMaxLostSingle(l)}
                                style={{ fontSize: 11, padding: '4px 9px' }}
                                title="Permanently remove lead from CRM system"
                              >
                                <Trash2 size={12} /> Remove
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <div className="pagination-container">
                <div>
                  Showing{' '}
                  <strong>
                    {maxLostPagination.total === 0 ? 0 : (maxLostPagination.page - 1) * maxLostPagination.limit + 1} -{' '}
                    {Math.min(maxLostPagination.page * maxLostPagination.limit, maxLostPagination.total)}
                  </strong>{' '}
                  of <strong>{maxLostPagination.total}</strong> max-limit leads (Page {maxLostPagination.page} of {maxLostPagination.totalPages})
                </div>
                <div className="pagination-controls">
                  <button
                    type="button"
                    className="btn-pagination"
                    disabled={maxLostPagination.page <= 1 || loading}
                    onClick={() => setMaxLostPage(p => Math.max(1, p - 1))}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="btn-pagination"
                    disabled={maxLostPagination.page >= maxLostPagination.totalPages || loading}
                    onClick={() => setMaxLostPage(p => Math.min(maxLostPagination.totalPages, p + 1))}
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : subTab === 'finance' ? (
        /* =====================================================
           SUB-TAB 4: BUSINESS VALUE (COURSE FEES) VS PAID COLLECTION
           ===================================================== */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
            <div
              className="template-card"
              style={{ padding: 16, borderTop: '3px solid #0284c7', cursor: 'pointer' }}
              onClick={() =>
                setDrilldownReq({
                  title: 'Total Business Value — All Business Leads',
                  subtitle: repFilter !== 'All' ? 'Filtered Counselor' : 'All Counselors',
                  showFinancials: true,
                  params: {
                    period,
                    fromDate: period === 'custom' ? fromDate : '',
                    toDate: period === 'custom' ? toDate : '',
                    repId: repFilter,
                    bucket: 'business_value',
                  },
                })
              }
              title="Click to view specific leads & fee details"
            >
              <div style={{ fontSize: 11, fontWeight: 700, color: '#0369a1' }}>TOTAL BUSINESS VALUE (COURSE FEES)</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#0f172a', marginTop: 6 }}>
                {formatINR(report.financialReport?.totalBusinessValue || 0)}
              </div>
              <div style={{ fontSize: 11, color: '#64748b' }}>Potential turnover across Business statuses • Click to view →</div>
            </div>
            <div
              className="template-card"
              style={{ padding: 16, borderTop: '3px solid #10b981', cursor: 'pointer' }}
              onClick={() =>
                setDrilldownReq({
                  title: 'Actual Collected — Paid Business Leads',
                  subtitle: repFilter !== 'All' ? 'Filtered Counselor' : 'All Counselors',
                  showFinancials: true,
                  params: {
                    period,
                    fromDate: period === 'custom' ? fromDate : '',
                    toDate: period === 'custom' ? toDate : '',
                    repId: repFilter,
                    bucket: 'collected',
                  },
                })
              }
              title="Click to view specific leads & payment details"
            >
              <div style={{ fontSize: 11, fontWeight: 700, color: '#047857' }}>ACTUAL COLLECTED (PAID AMOUNT)</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#059669', marginTop: 6 }}>
                {formatINR(report.financialReport?.totalPaidAmount || 0)}
              </div>
              <div style={{ fontSize: 11, color: '#64748b' }}>
                Collection Rate: <strong>{report.financialReport?.collectionRate || 0}%</strong> • Click to view →
              </div>
            </div>
            <div
              className="template-card"
              style={{ padding: 16, borderTop: '3px solid #f59e0b', cursor: 'pointer' }}
              onClick={() =>
                setDrilldownReq({
                  title: 'Pending Balance Receivable — Leads With Balance Due',
                  subtitle: repFilter !== 'All' ? 'Filtered Counselor' : 'All Counselors',
                  showFinancials: true,
                  params: {
                    period,
                    fromDate: period === 'custom' ? fromDate : '',
                    toDate: period === 'custom' ? toDate : '',
                    repId: repFilter,
                    bucket: 'pending_balance',
                  },
                })
              }
              title="Click to view leads with pending balance"
            >
              <div style={{ fontSize: 11, fontWeight: 700, color: '#b45309' }}>PENDING BALANCE RECEIVABLE</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#d97706', marginTop: 6 }}>
                {formatINR(report.financialReport?.totalPendingBalance || 0)}
              </div>
              <div style={{ fontSize: 11, color: '#64748b' }}>Course Fees minus Paid Amount • Click to view →</div>
            </div>
            <div
              className="template-card"
              style={{ padding: 16, borderTop: '3px solid #059669', background: '#f0fdf4', cursor: 'pointer' }}
              onClick={() =>
                setDrilldownReq({
                  title: 'Admission Revenue — Converted & Onboarded Leads',
                  subtitle: repFilter !== 'All' ? 'Filtered Counselor' : 'All Counselors',
                  showFinancials: true,
                  params: {
                    period,
                    fromDate: period === 'custom' ? fromDate : '',
                    toDate: period === 'custom' ? toDate : '',
                    repId: repFilter,
                    bucket: 'admission_revenue',
                  },
                })
              }
              title="Click to view Converted & Onboarded admission leads"
            >
              <div style={{ fontSize: 11, fontWeight: 700, color: '#047857', display: 'flex', alignItems: 'center' }}>
                <span>ADMISSION REVENUE</span>
                <InfoHint text="Calculation: Counts & collected revenue across Converted + Onboarded admissions." size={12} color="#047857" align="right" />
              </div>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#059669', marginTop: 6 }}>
                {formatINR(report.financialReport?.admissionRevenue || 0)}
              </div>
              <div style={{ fontSize: 11, color: '#475569' }}>
                {report.financialReport?.admissionCount || 0} admissions • Fees: <strong>{formatINR(report.financialReport?.admissionTurnover || 0)}</strong>
              </div>
            </div>
          </div>

          {/* By Milestone */}
          <div className="template-card">
            <div className="template-card-header">
              <h3>Revenue by Business Milestone</h3>
              <span style={{ fontSize: 11, color: '#64748b' }}>Click any row to view leads</span>
            </div>
            <div className="template-card-body" style={{ padding: 0 }}>
              <table className="leads-table">
                <thead>
                  <tr>
                    <th>Milestone</th>
                    <th>Leads</th>
                    <th>Course Fees (Business Value)</th>
                    <th>Paid Amount (Collected)</th>
                    <th>Pending Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {(report.financialReport?.byMilestone || []).map(m => (
                    <tr
                      key={m.status}
                      style={{ cursor: 'pointer' }}
                      onClick={() =>
                        setDrilldownReq({
                          title: `${m.status} — Lead Breakdown`,
                          subtitle: 'Business Milestone',
                          showFinancials: true,
                          params: {
                            period,
                            fromDate: period === 'custom' ? fromDate : '',
                            toDate: period === 'custom' ? toDate : '',
                            repId: repFilter,
                            leadStatus: m.status,
                          },
                        })
                      }
                      title={`Click to view ${m.status} leads`}
                    >
                      <td style={{ fontWeight: 700, color: '#0369a1', textDecoration: 'underline', textUnderlineOffset: 2 }}>{m.status}</td>
                      <td>{m.count}</td>
                      <td style={{ fontWeight: 700 }}>{formatINR(m.businessValue)}</td>
                      <td style={{ fontWeight: 700, color: '#059669' }}>{formatINR(m.paidAmount)}</td>
                      <td style={{ color: '#d97706', fontWeight: 600 }}>{formatINR(m.pendingBalance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* By Program Master */}
          <div className="template-card">
            <div className="template-card-header">
              <h3>Revenue by Approved Course Program</h3>
              <span style={{ fontSize: 11, color: '#64748b' }}>Click any row to view leads</span>
            </div>
            <div className="template-card-body" style={{ padding: 0 }}>
              <table className="leads-table">
                <thead>
                  <tr>
                    <th>Course Program</th>
                    <th>Business Leads</th>
                    <th>Course Fees (Business Value)</th>
                    <th>Paid Amount (Collected)</th>
                    <th>Pending Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {(report.financialReport?.byProgram || []).length === 0 ? (
                    <tr><td colSpan={5} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No business records yet.</td></tr>
                  ) : (
                    report.financialReport.byProgram.map(p => (
                      <tr
                        key={p.program}
                        style={{ cursor: 'pointer' }}
                        onClick={() =>
                          setDrilldownReq({
                            title: `${p.program} — Business Leads`,
                            subtitle: 'Course Program Revenue Breakdown',
                            showFinancials: true,
                            params: {
                              period,
                              fromDate: period === 'custom' ? fromDate : '',
                              toDate: period === 'custom' ? toDate : '',
                              repId: repFilter,
                              programName: p.program,
                              bucket: 'business_value',
                            },
                          })
                        }
                        title={`Click to view ${p.program} leads`}
                      >
                        <td style={{ fontWeight: 700, color: '#0369a1', textDecoration: 'underline', textUnderlineOffset: 2 }}>{p.program}</td>
                        <td>{p.count}</td>
                        <td style={{ fontWeight: 700 }}>{formatINR(p.businessValue)}</td>
                        <td style={{ fontWeight: 700, color: '#059669' }}>{formatINR(p.paidAmount)}</td>
                        <td style={{ color: '#d97706', fontWeight: 600 }}>{formatINR(p.pendingBalance)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* =====================================================
           SUB-TAB 5: COUNSELOR PERFORMANCE MATRIX
           ===================================================== */
        <div className="template-card">
          <div className="template-card-header">
            <h3>Counselor Performance, Heat Split &amp; Revenue Matrix</h3>
            <button
              type="button"
              className="btn-pulse-secondary"
              style={{ fontSize: 11, padding: '4px 10px' }}
              onClick={() =>
                downloadCsv(
                  `counselor-matrix-${new Date().toISOString().slice(0, 10)}.csv`,
                  ['Counselor', 'Assigned', 'HOT', 'WARM', 'COLD', 'Non-Connect', 'Non-Prospect', 'Lost', 'Qualified', 'Converted', 'Onboarded', 'Steps Logged', 'Course Fees', 'Paid Collected', 'Admission Count (Conv + Onb)', 'Admission Fees', 'Admission Revenue (Paid)', 'Conversion %'],
                  (report.counselorMatrix || []).map(c => [
                    c.name, c.totalAssigned, c.hot, c.warm, c.cold, c.nonConnect, c.nonProspect,
                    c.lost, c.qualified, c.converted, c.onboarded, c.totalSteps,
                    c.businessValue, c.paidCollection,
                    c.admissionCount || 0, c.admissionTurnover || 0, c.admissionRevenue || 0,
                    `${c.conversionRate}%`,
                  ])
                )
              }
            >
              <Download size={12} /> Export CSV
            </button>
          </div>
          <div className="template-card-body" style={{ padding: 0 }}>
            <div className="leads-table-container">
              <table className="leads-table">
                <thead>
                  <tr>
                    <th>Counselor</th>
                    <th>Assigned</th>
                    <th style={{ color: '#dc2626' }}>HOT</th>
                    <th style={{ color: '#d97706' }}>WARM</th>
                    <th style={{ color: '#2563eb' }}>COLD</th>
                    <th>Non-Connect</th>
                    <th>Non-Prospect</th>
                    <th>Lost</th>
                    <th>Qual / Conv / Onb</th>
                    <th style={{ color: '#047857' }}>
                      Admission Revenue
                      <InfoHint text="Collected revenue, admission count & fees from Converted + Onboarded." size={12} color="#047857" />
                    </th>
                    <th>Steps</th>
                    <th>Course Fees / Paid</th>
                  </tr>
                </thead>
                <tbody>
                  {(report.counselorMatrix || []).map(c => {
                    const baseParams = {
                      period,
                      fromDate: period === 'custom' ? fromDate : '',
                      toDate: period === 'custom' ? toDate : '',
                      repId: c.id,
                    }
                    return (
                      <tr key={c.id}>
                        <td>
                          <div style={{ fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <span>{c.name}</span>
                            {c.active === false && (
                              <span style={{ fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 10, background: '#fee2e2', color: '#991b1b' }}>
                                Disabled
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 11, color: '#64748b' }}>{c.title}</div>
                        </td>
                        <td
                          style={{ fontWeight: 700, cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                          onClick={() => setDrilldownReq({ title: `${c.name} — Assigned Leads`, params: baseParams })}
                        >
                          {c.totalAssigned}
                        </td>
                        <td
                          style={{ fontWeight: 700, color: '#dc2626', cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                          onClick={() => setDrilldownReq({ title: `${c.name} — HOT Leads`, params: { ...baseParams, leadStatus: 'HOT' } })}
                        >
                          {c.hot}
                        </td>
                        <td
                          style={{ fontWeight: 700, color: '#d97706', cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                          onClick={() => setDrilldownReq({ title: `${c.name} — WARM Leads`, params: { ...baseParams, leadStatus: 'WARM' } })}
                        >
                          {c.warm}
                        </td>
                        <td
                          style={{ fontWeight: 700, color: '#2563eb', cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                          onClick={() => setDrilldownReq({ title: `${c.name} — COLD Leads`, params: { ...baseParams, leadStatus: 'COLD' } })}
                        >
                          {c.cold}
                        </td>
                        <td
                          style={{ cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                          onClick={() => setDrilldownReq({ title: `${c.name} — NON-CONNECT Leads`, params: { ...baseParams, leadStatus: 'NON-CONNECT' } })}
                        >
                          {c.nonConnect}
                        </td>
                        <td
                          style={{ cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                          onClick={() => setDrilldownReq({ title: `${c.name} — NON PROSPECT Leads`, params: { ...baseParams, leadStatus: 'NON PROSPECT' } })}
                        >
                          {c.nonProspect}
                        </td>
                        <td
                          style={{ cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                          onClick={() => setDrilldownReq({ title: `${c.name} — LOST Leads`, params: { ...baseParams, leadStatus: 'LOST' } })}
                        >
                          {c.lost}
                        </td>
                        <td style={{ fontSize: 12, fontWeight: 700, color: '#047857' }}>
                          <span
                            style={{ cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                            onClick={() => setDrilldownReq({ title: `${c.name} — Qualified Business`, showFinancials: true, params: { ...baseParams, leadStatus: 'QUALIFIED BUSINESS' } })}
                          >
                            {c.qualified}
                          </span>{' / '}
                          <span
                            style={{ cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                            onClick={() => setDrilldownReq({ title: `${c.name} — Converted Business`, showFinancials: true, params: { ...baseParams, leadStatus: 'CONVERTED BUSINESS' } })}
                          >
                            {c.converted}
                          </span>{' / '}
                          <span
                            style={{ cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                            onClick={() => setDrilldownReq({ title: `${c.name} — Onboarded Business`, showFinancials: true, params: { ...baseParams, leadStatus: 'ONBOARDED BUSINESS' } })}
                          >
                            {c.onboarded}
                          </span>
                        </td>
                        <td
                          style={{ fontSize: 12, background: '#f0fdf4', cursor: 'pointer' }}
                          onClick={() => setDrilldownReq({ title: `${c.name} — Admission Revenue Leads`, showFinancials: true, params: { ...baseParams, bucket: 'admission_revenue' } })}
                        >
                          <div style={{ fontWeight: 800, color: '#059669', textDecoration: 'underline', textUnderlineOffset: 2 }}>{formatINR(c.admissionRevenue || 0)}</div>
                          <div style={{ fontSize: 11, color: '#475569' }}>
                            {c.admissionCount || 0} adm. • Fees: {formatINR(c.admissionTurnover || 0)}
                          </div>
                        </td>
                        <td>{c.totalSteps}</td>
                        <td
                          style={{ fontSize: 12, cursor: 'pointer' }}
                          onClick={() => setDrilldownReq({ title: `${c.name} — Business & Payment Leads`, showFinancials: true, params: { ...baseParams, bucket: 'business_value' } })}
                        >
                          <div style={{ textDecoration: 'underline', textUnderlineOffset: 2 }}><strong>{formatINR(c.businessValue)}</strong></div>
                          <div style={{ fontSize: 11, color: '#059669' }}>Paid: {formatINR(c.paidCollection)}</div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <ReportLeadsDrilldownModal request={drilldownReq} onClose={() => setDrilldownReq(null)} />
    </div>
  )
}
