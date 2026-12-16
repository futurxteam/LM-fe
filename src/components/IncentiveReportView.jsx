import React, { useState, useEffect, useCallback } from 'react'
import { IndianRupee, RefreshCw, Download, Users, UserCheck, FileText, ArrowLeft, Calendar, X } from 'lucide-react'
import { api } from '../api'
import { formatINR } from '../constants/leadLifecycle'
import InfoHint from './InfoHint'

function csvEscape(v) {
  const s = String(v ?? '').replace(/\r?\n/g, ' ')
  return s.includes(',') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s
}

export default function IncentiveReportView({ onBack = null, showNotify = null, isAdmin = false, isManager = false }) {
  const nowMonth = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`
  const [period, setPeriod] = useState('current_month') // 'current_month' | 'till_date' | 'custom'
  const [month, setMonth] = useState(nowMonth)
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [activeTab, setActiveTab] = useState('reps') // 'reps' | 'managers' | 'leads'
  const [leadFilter, setLeadFilter] = useState('all') // 'all' | 'eligible' | 'in_progress'
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState(null)
  const [eligibleLeadsPopup, setEligibleLeadsPopup] = useState(null) // { name, eligibleAmount, leads: [] }
  const [expandedEligibleLeadId, setExpandedEligibleLeadId] = useState(null)
  const [progressLeadsPopup, setProgressLeadsPopup] = useState(null) // { name, leads: [] }
  const [expandedAuditLeadId, setExpandedAuditLeadId] = useState(null)

  const loadReport = useCallback(async () => {
    if (period === 'custom' && (!fromDate || !toDate)) return
    setLoading(true)
    try {
      const res = await api.getIncentiveReport({
        period,
        month: period === 'current_month' ? month : '',
        fromDate: period === 'custom' ? fromDate : '',
        toDate: period === 'custom' ? toDate : '',
      })
      if (res?.success) setData(res)
    } catch (err) {
      showNotify?.('error', err.message || 'Failed to load Incentive Report')
    } finally {
      setLoading(false)
    }
  }, [period, month, fromDate, toDate, showNotify])

  useEffect(() => {
    loadReport()
  }, [loadReport])

  const config = data?.config || { thresholdAmount: 10000, salesCommissionPct: 10, managerCommissionPct: 5 }
  const summary = data?.summary || {}
  const periodMeta = data?.periodMeta || {}
  const bySalesRep = data?.bySalesRep || []
  const byManager = data?.byManager || []
  const allLeads = data?.leads || []

  const filteredLeads = allLeads.filter(l => {
    if (leadFilter === 'eligible') return l.isEligible
    if (leadFilter === 'in_progress') return !l.isEligible && l.periodPaid > 0
    return true
  })

  const handleExportCsv = () => {
    const headers = [
      'Student',
      'Phone',
      'Course',
      'Advisor',
      'Stage',
      'Lifetime Paid (INR)',
      'This Period Paid (INR)',
      'Eligible',
      'Progress %',
      'Remaining Needed (INR)',
      `Sales Incentive (${config.salesCommissionPct}%)`,
      `Manager Incentive (${config.managerCommissionPct}%)`,
    ]
    const rows = allLeads.map(l => [
      l.fullName,
      l.phone,
      l.courseProgram,
      l.assignedRepName,
      l.leadStatus,
      l.lifetimePaid,
      l.periodPaid,
      l.isEligible ? 'YES' : 'NO',
      `${l.progressPct}%`,
      l.remainingToUnlock,
      l.salesCommission,
      l.managerCommission,
    ])
    const csv = [headers, ...rows].map(r => r.map(csvEscape).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `Incentive-Report-${periodMeta.monthKey || 'export'}.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header & Period Controls */}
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
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          {onBack && (
            <button
              type="button"
              className="btn-pulse-secondary"
              onClick={onBack}
              style={{ fontSize: 12, padding: '6px 12px', display: 'inline-flex', alignItems: 'center', gap: 5 }}
            >
              <ArrowLeft size={14} /> All Reports
            </button>
          )}
          <div>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
              <IndianRupee size={19} color="#059669" /> Monthly Incentive Report
            </h2>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
              Rule: <strong>Converted / Onboarded</strong> leads reaching <strong>≥ {formatINR(config.thresholdAmount)}</strong> cumulative paid • Sales: <strong>{config.salesCommissionPct}%</strong> (own leads) • Manager Team: <strong>{config.managerCommissionPct}%</strong> (team members only)
              {period === 'current_month' && periodMeta.daysLeftInMonth !== undefined && (
                <span> • Resets in <strong>{periodMeta.daysLeftInMonth} day{periodMeta.daysLeftInMonth === 1 ? '' : 's'}</strong></span>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {[
            { id: 'today', label: 'Today' },
            { id: 'current_month', label: 'Monthly' },
            { id: 'till_date', label: 'Till Now' },
            { id: 'custom', label: 'Custom Range' },
          ].map(p => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id)}
              style={{
                padding: '6px 12px',
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
                border: period === p.id ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
                background: period === p.id ? '#0284c7' : '#fff',
                color: period === p.id ? '#fff' : '#334155',
              }}
            >
              {p.label}
            </button>
          ))}

          {period === 'current_month' && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Calendar size={13} color="#64748b" />
              <input
                type="month"
                value={month}
                onChange={e => setMonth(e.target.value)}
                style={{ padding: '5px 8px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 12, fontWeight: 600 }}
              />
            </div>
          )}

          {period === 'custom' && (
            <>
              <input
                type="date"
                value={fromDate}
                onChange={e => setFromDate(e.target.value)}
                style={{ padding: '5px 8px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 12 }}
              />
              <span style={{ fontSize: 12, color: '#64748b' }}>to</span>
              <input
                type="date"
                value={toDate}
                onChange={e => setToDate(e.target.value)}
                style={{ padding: '5px 8px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 12 }}
              />
            </>
          )}

          <button
            type="button"
            className="btn-pulse-secondary"
            onClick={loadReport}
            style={{ fontSize: 12, padding: '6px 10px', display: 'inline-flex', alignItems: 'center', gap: 5 }}
          >
            <RefreshCw size={13} /> Refresh
          </button>
          <button
            type="button"
            className="btn-pulse"
            onClick={handleExportCsv}
            style={{ fontSize: 12, padding: '6px 12px', display: 'inline-flex', alignItems: 'center', gap: 5, background: '#0f172a' }}
          >
            <Download size={13} /> Export CSV
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: 12 }}>
        <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', padding: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b' }}>ELIGIBLE COLLECTED AMT</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#0f172a', marginTop: 4 }}>{formatINR(summary.totalEligibleRevenue || 0)}</div>
          <div style={{ fontSize: 11, color: '#16a34a', fontWeight: 600 }}>{summary.eligibleLeadsCount || 0} eligible lead(s) (≥ {formatINR(config.thresholdAmount)})</div>
        </div>
        <div style={{ background: '#f0fdf4', borderRadius: 12, border: '1px solid #bbf7d0', padding: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#166534', display: 'flex', alignItems: 'center', gap: 5 }}>
            <span>SALES INCENTIVE</span>
            <InfoHint text={`${config.salesCommissionPct}% incentive on eligible collections per sales advisor.`} color="#166534" size={12} />
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#14532d', marginTop: 4 }}>{formatINR(summary.totalSalesCommission || 0)}</div>
          <div style={{ fontSize: 11, color: '#15803d', fontWeight: 600 }}>Across {bySalesRep.length} advisor(s)</div>
        </div>
        {(isAdmin || isManager) && (
          <div style={{ background: '#eef2ff', borderRadius: 12, border: '1px solid #c7d2fe', padding: 16 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#3730a3', display: 'flex', alignItems: 'center', gap: 5 }}>
              <span>MANAGER TEAM INCENTIVE</span>
              <InfoHint text={`${config.managerCommissionPct}% incentive on eligible team members' collections (excludes manager's own personal leads).`} color="#3730a3" size={12} />
            </div>
            <div style={{ fontSize: 22, fontWeight: 800, color: '#312e81', marginTop: 4 }}>{formatINR(summary.totalManagerCommission || 0)}</div>
            <div style={{ fontSize: 11, color: '#4338ca', fontWeight: 600 }}>Across {byManager.length} manager(s)</div>
          </div>
        )}
        <div
          onClick={() => {
            setActiveTab('leads')
            setLeadFilter('in_progress')
          }}
          style={{ background: '#fffbeb', borderRadius: 12, border: '1px solid #fde68a', padding: 16, cursor: 'pointer' }}
        >
          <div style={{ fontSize: 11, fontWeight: 700, color: '#92400e', display: 'flex', alignItems: 'center', gap: 5 }}>
            <span>NEAR THRESHOLD</span>
            <InfoHint text={`Leads paid > ₹0 and < ${formatINR(config.thresholdAmount)} in this period.`} color="#92400e" size={12} align="right" />
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#92400e', marginTop: 4 }}>{summary.inProgressLeadsCount || 0}</div>
          <div style={{ fontSize: 11, color: '#b45309', fontWeight: 600 }}>Possible to reach threshold • Click to view →</div>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => setActiveTab('reps')}
          style={{
            padding: '7px 14px',
            borderRadius: 8,
            fontSize: 12,
            fontWeight: 700,
            cursor: 'pointer',
            border: activeTab === 'reps' ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
            background: activeTab === 'reps' ? '#eff6ff' : '#fff',
            color: activeTab === 'reps' ? '#0369a1' : '#475569',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <Users size={14} /> By Sales Advisor ({bySalesRep.length})
        </button>
        {(isAdmin || isManager) && (
          <button
            type="button"
            onClick={() => setActiveTab('managers')}
            style={{
              padding: '7px 14px',
              borderRadius: 8,
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
              border: activeTab === 'managers' ? '1.5px solid #4f46e5' : '1px solid #cbd5e1',
              background: activeTab === 'managers' ? '#eef2ff' : '#fff',
              color: activeTab === 'managers' ? '#3730a3' : '#475569',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <UserCheck size={14} /> By Group Manager ({byManager.length})
          </button>
        )}
        <button
          type="button"
          onClick={() => setActiveTab('leads')}
          style={{
            padding: '7px 14px',
            borderRadius: 8,
            fontSize: 12,
            fontWeight: 700,
            cursor: 'pointer',
            border: activeTab === 'leads' ? '1.5px solid #059669' : '1px solid #cbd5e1',
            background: activeTab === 'leads' ? '#ecfdf5' : '#fff',
            color: activeTab === 'leads' ? '#047857' : '#475569',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <FileText size={14} /> Lead-Level Audit ({allLeads.length})
        </button>
      </div>

      {/* Main Common Table Card */}
      <div className="template-card">
        <div className="template-card-header">
          <h3>
            {activeTab === 'reps'
              ? `Sales Advisors Incentive Breakdown (${periodMeta.label || ''})`
              : activeTab === 'managers'
                ? `Group Managers Team Incentive (${periodMeta.label || ''})`
                : `Lead-Level Payment & Incentive Audit (${periodMeta.label || ''})`}
          </h3>
          {activeTab === 'leads' && (
            <div style={{ display: 'flex', gap: 6 }}>
              {[
                { id: 'all', label: `All (${allLeads.length})` },
                { id: 'eligible', label: `Eligible (${allLeads.filter(l => l.isEligible).length})` },
                { id: 'in_progress', label: `In Progress (${allLeads.filter(l => !l.isEligible && l.periodPaid > 0).length})` },
              ].map(f => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setLeadFilter(f.id)}
                  style={{
                    padding: '3px 9px',
                    borderRadius: 6,
                    fontSize: 11,
                    fontWeight: 700,
                    border: '1px solid rgba(255,255,255,0.25)',
                    background: leadFilter === f.id ? '#fff' : 'rgba(255,255,255,0.12)',
                    color: leadFilter === f.id ? '#0f172a' : '#fff',
                    cursor: 'pointer',
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="template-card-body" style={{ padding: 0 }}>
          {loading ? (
            <div className="data-loader-container">
              <div className="data-loader-spinner" />
              <div className="data-loader-text">Calculating monthly incentives...</div>
            </div>
          ) : activeTab === 'reps' ? (
            <div className="leads-table-container">
              <table className="leads-table">
                <thead>
                  <tr>
                    <th>Sales Advisor</th>
                    <th>Eligible Leads</th>
                    <th>Eligible Amt (This Period)</th>
                    <th>
                      Incentive <InfoHint text={`${config.salesCommissionPct}% of eligible collected amount.`} size={12} />
                    </th>
                    <th>
                      Near Threshold <InfoHint text={`Leads paid > ₹0 and < ${formatINR(config.thresholdAmount)} in this period.`} size={12} />
                    </th>
                    <th>Progress to Unlock</th>
                  </tr>
                </thead>
                <tbody>
                  {bySalesRep.length === 0 ? (
                    <tr><td colSpan={6} style={{ textAlign: 'center', padding: 28, color: '#94a3b8' }}>No sales advisors found.</td></tr>
                  ) : (
                    bySalesRep.map(r => (
                      <tr key={r.repId}>
                        <td>
                          <div style={{ fontWeight: 700, color: '#0f172a' }}>{r.name}</div>
                          <div style={{ fontSize: 11, color: '#64748b' }}>{r.title}</div>
                        </td>
                        <td
                          style={{ fontWeight: 700, color: '#0369a1', cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                          onClick={() => {
                            setExpandedEligibleLeadId(null)
                            setEligibleLeadsPopup({
                              name: r.name,
                              eligibleAmount: r.eligibleAmount || 0,
                              leads: r.eligibleLeadsList || [],
                            })
                          }}
                          title="Click to view eligible leads and transaction details"
                        >
                          {r.eligibleLeadsCount}
                        </td>
                        <td
                          style={{ fontWeight: 700, color: '#059669', cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                          onClick={() => {
                            setExpandedEligibleLeadId(null)
                            setEligibleLeadsPopup({
                              name: r.name,
                              eligibleAmount: r.eligibleAmount || 0,
                              leads: r.eligibleLeadsList || [],
                            })
                          }}
                          title="Click to view eligible leads and transaction details"
                        >
                          {formatINR(r.eligibleAmount)}
                        </td>
                        <td style={{ fontWeight: 800, color: '#059669', fontSize: 14 }}>{formatINR(r.commissionEarned)}</td>
                        <td
                          style={{ cursor: 'pointer' }}
                          onClick={() =>
                            setProgressLeadsPopup({
                              name: r.name,
                              leads: r.completableLeadsList || [],
                            })
                          }
                          title="Click to view leads that can be completed to reach incentive"
                        >
                          <div style={{ fontWeight: 600, color: '#0f172a', textDecoration: 'underline', textUnderlineOffset: 2 }}>
                            {r.inProgressLeadsCount} lead(s)
                          </div>
                          <div style={{ fontSize: 11, color: '#64748b' }}>Collected: {formatINR(r.inProgressPaid)}</div>
                        </td>
                        <td
                          style={{ minWidth: 165, cursor: 'pointer' }}
                          onClick={() =>
                            setProgressLeadsPopup({
                              name: r.name,
                              leads: r.completableLeadsList || [],
                            })
                          }
                          title="Click to view leads that can be completed to reach incentive"
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 700, marginBottom: 4 }}>
                            <span style={{ color: r.progressPct >= 100 ? '#15803d' : '#0284c7' }}>{r.progressPct}%</span>
                            <span style={{ color: '#64748b', fontWeight: 500 }}>
                              {r.remainingToNextUnlock > 0 ? `${formatINR(r.remainingToNextUnlock)} needed` : 'Unlocked'}
                            </span>
                          </div>
                          <div style={{ height: 6, background: '#e2e8f0', borderRadius: 99, overflow: 'hidden' }}>
                            <div
                              style={{
                                height: '100%',
                                width: `${r.progressPct}%`,
                                background: r.progressPct >= 100 ? '#16a34a' : '#0284c7',
                                borderRadius: 99,
                              }}
                            />
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : activeTab === 'managers' ? (
            <div className="leads-table-container">
              <table className="leads-table">
                <thead>
                  <tr>
                    <th>Group Manager</th>
                    <th>Team / Mode</th>
                    <th>Team Eligible Leads</th>
                    <th>Team Eligible Amt</th>
                    <th>
                      Team Incentive <InfoHint text={`${config.managerCommissionPct}% of team members' eligible collections (excludes manager's own leads).`} size={12} />
                    </th>
                    <th>
                      Personal Incentive <InfoHint text={`${config.salesCommissionPct}% of manager's own eligible leads (including manually added leads).`} size={12} />
                    </th>
                    <th>Total Payout</th>
                  </tr>
                </thead>
                <tbody>
                  {byManager.length === 0 ? (
                    <tr><td colSpan={7} style={{ textAlign: 'center', padding: 28, color: '#94a3b8' }}>No group managers found.</td></tr>
                  ) : (
                    byManager.map(m => (
                      <tr key={m.managerId}>
                        <td style={{ fontWeight: 700, color: '#0f172a' }}>{m.name}</td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{m.teamName}</div>
                          <div style={{ fontSize: 11, color: '#64748b' }}>{m.isManageOnly ? 'Manage Only' : 'Get Leads & Manage'}</div>
                        </td>
                        <td
                          style={{ cursor: 'pointer' }}
                          onClick={() => {
                            setExpandedEligibleLeadId(null)
                            setEligibleLeadsPopup({
                              name: m.name,
                              eligibleAmount: m.teamEligibleAmount || 0,
                              leads: m.eligibleLeadsList || [],
                            })
                          }}
                          title="Click to view team eligible leads and transaction details"
                        >
                          <div style={{ fontWeight: 700, color: '#4f46e5', textDecoration: 'underline', textUnderlineOffset: 2 }}>
                            {m.teamEligibleLeadsCount}
                          </div>
                          <div
                            style={{ fontSize: 10.5, color: '#0284c7', marginTop: 2, textDecoration: 'underline', textUnderlineOffset: 2 }}
                            onClick={e => {
                              e.stopPropagation()
                              setProgressLeadsPopup({
                                name: m.name,
                                leads: m.completableLeadsList || [],
                              })
                            }}
                            title="Click to view team leads that can be completed to reach incentive"
                          >
                            {(m.completableLeadsList || []).length} to complete
                          </div>
                        </td>
                        <td
                          style={{ fontWeight: 700, color: '#059669', cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                          onClick={() => {
                            setExpandedEligibleLeadId(null)
                            setEligibleLeadsPopup({
                              name: m.name,
                              eligibleAmount: m.teamEligibleAmount || 0,
                              leads: m.eligibleLeadsList || [],
                            })
                          }}
                          title="Click to view team eligible leads and transaction details"
                        >
                          {formatINR(m.teamEligibleAmount)}
                        </td>
                        <td style={{ fontWeight: 800, color: '#4f46e5' }}>{formatINR(m.managerCommissionEarned)}</td>
                        <td style={{ fontWeight: 700, color: '#059669' }}>{formatINR(m.personalCommissionEarned)}</td>
                        <td style={{ fontWeight: 800, color: '#0f172a', fontSize: 14 }}>{formatINR(m.totalCommissionEarned)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="leads-table-container">
              <table className="leads-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Advisor</th>
                    <th>Stage</th>
                    <th>Lifetime Paid</th>
                    <th>This Period Paid</th>
                    <th>Eligibility &amp; Progress</th>
                    <th>Sales Incentive</th>
                    {(isAdmin || isManager) && <th>Mgr Incentive</th>}
                  </tr>
                </thead>
                <tbody>
                  {filteredLeads.length === 0 ? (
                    <tr><td colSpan={isAdmin || isManager ? 8 : 7} style={{ textAlign: 'center', padding: 28, color: '#94a3b8' }}>No matching payment records in this period.</td></tr>
                  ) : (
                    filteredLeads.map(l => {
                      const isExpanded = expandedAuditLeadId === l.leadId
                      const txns = Array.isArray(l.transactions) ? l.transactions : []
                      const effectiveFee = l.agreedAmount != null ? l.agreedAmount : l.courseFees
                      return (
                        <React.Fragment key={l.leadId}>
                          <tr
                            onClick={() => setExpandedAuditLeadId(prev => (prev === l.leadId ? null : l.leadId))}
                            style={{ cursor: 'pointer', background: isExpanded ? '#f8fafc' : undefined }}
                            title="Click to show all transaction details"
                          >
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <span style={{ fontSize: 11, color: '#64748b', width: 12, display: 'inline-block' }}>
                                  {isExpanded ? '▾' : '▸'}
                                </span>
                                <div>
                                  <div style={{ fontWeight: 700, color: '#0f172a' }}>
                                    {l.fullName}
                                    <span
                                      style={{
                                        marginLeft: 6,
                                        fontSize: 10,
                                        fontWeight: 600,
                                        color: '#4f46e5',
                                        background: '#eef2ff',
                                        padding: '1px 6px',
                                        borderRadius: 99,
                                      }}
                                    >
                                      {txns.length} txn{txns.length === 1 ? '' : 's'}
                                    </span>
                                  </div>
                                  <div style={{ fontSize: 11, color: '#64748b' }}>{l.phone} • {l.courseProgram}</div>
                                </div>
                              </div>
                            </td>
                            <td style={{ fontWeight: 600 }}>{l.assignedRepName}</td>
                            <td style={{ fontSize: 11, fontWeight: 700 }}>{l.leadStatus}</td>
                            <td style={{ color: '#64748b' }}>{formatINR(l.lifetimePaid)}</td>
                            <td style={{ fontWeight: 800, color: '#0f172a' }}>{formatINR(l.periodPaid)}</td>
                            <td style={{ minWidth: 185 }}>
                              {l.isEligible ? (
                                <span style={{ fontSize: 11, fontWeight: 800, padding: '3px 9px', borderRadius: 12, background: '#dcfce7', color: '#15803d' }}>
                                  Eligible (100%)
                                </span>
                              ) : (
                                <div>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 700, marginBottom: 3 }}>
                                    <span style={{ color: '#d97706' }}>{l.progressPct}%</span>
                                    <span style={{ color: '#64748b' }}>{formatINR(l.remainingToUnlock)} more needed</span>
                                  </div>
                                  <div style={{ height: 5, background: '#e2e8f0', borderRadius: 99, overflow: 'hidden' }}>
                                    <div style={{ height: '100%', width: `${l.progressPct}%`, background: '#f59e0b', borderRadius: 99 }} />
                                  </div>
                                </div>
                              )}
                            </td>
                            <td style={{ fontWeight: 800, color: l.salesCommission > 0 ? '#059669' : '#94a3b8' }}>
                              {formatINR(l.salesCommission)}
                            </td>
                            {(isAdmin || isManager) && (
                              <td style={{ fontWeight: 700, color: l.managerCommission > 0 ? '#4f46e5' : '#94a3b8' }}>
                                {formatINR(l.managerCommission)}
                              </td>
                            )}
                          </tr>
                          {isExpanded && (
                            <tr>
                              <td colSpan={isAdmin || isManager ? 8 : 7} style={{ padding: '10px 16px 14px 30px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                                <div
                                  style={{
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    gap: 12,
                                    fontSize: 11,
                                    color: '#334155',
                                    background: '#fff',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: 8,
                                    padding: '8px 12px',
                                    marginBottom: 8,
                                  }}
                                >
                                  {effectiveFee != null && (
                                    <div>
                                      <span style={{ color: '#64748b' }}>Agreed Fee: </span>
                                      <strong>{formatINR(effectiveFee)}</strong>
                                    </div>
                                  )}
                                  <div>
                                    <span style={{ color: '#64748b' }}>Total Paid: </span>
                                    <strong>{formatINR(l.lifetimePaid ?? l.periodPaid)}</strong>
                                  </div>
                                  <div>
                                    <span style={{ color: '#64748b' }}>This Period: </span>
                                    <strong style={{ color: '#059669' }}>{formatINR(l.periodPaid)}</strong>
                                  </div>
                                  {l.balanceDue != null && (
                                    <div>
                                      <span style={{ color: '#64748b' }}>Balance: </span>
                                      <strong style={{ color: l.balanceDue > 0 ? '#d97706' : '#059669' }}>{formatINR(l.balanceDue)}</strong>
                                    </div>
                                  )}
                                </div>
                                {txns.length === 0 ? (
                                  <div style={{ fontSize: 12, color: '#64748b', padding: '4px 2px' }}>No itemized transaction records found.</div>
                                ) : (
                                  <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, overflow: 'hidden', background: '#fff' }}>
                                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.5 }}>
                                      <thead>
                                        <tr style={{ background: '#f1f5f9', color: '#475569', textAlign: 'left' }}>
                                          <th style={{ padding: '6px 10px', fontWeight: 700 }}>Date</th>
                                          <th style={{ padding: '6px 10px', fontWeight: 700 }}>Mode</th>
                                          <th style={{ padding: '6px 10px', fontWeight: 700 }}>Ref / Note</th>
                                          <th style={{ padding: '6px 10px', fontWeight: 700 }}>Recorded By</th>
                                          <th style={{ padding: '6px 10px', fontWeight: 700, textAlign: 'right' }}>Amount</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {txns.map((t, idx) => (
                                          <tr key={t.id || idx} style={{ borderTop: idx > 0 ? '1px solid #f1f5f9' : 'none', background: t.inPeriod ? '#fff' : '#f8fafc' }}>
                                            <td style={{ padding: '7px 10px', whiteSpace: 'nowrap', color: '#334155' }}>
                                              <div>
                                                {t.receiptDate
                                                  ? new Date(t.receiptDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                                                  : '—'}
                                              </div>
                                              <span
                                                style={{
                                                  display: 'inline-block',
                                                  marginTop: 2,
                                                  fontSize: 9.5,
                                                  fontWeight: 700,
                                                  padding: '1px 5px',
                                                  borderRadius: 4,
                                                  background: t.inPeriod ? '#dcfce7' : '#e2e8f0',
                                                  color: t.inPeriod ? '#166534' : '#475569',
                                                }}
                                              >
                                                {t.inPeriod ? 'In Period' : 'Other Period'}
                                              </span>
                                            </td>
                                            <td style={{ padding: '7px 10px', color: '#334155', fontWeight: 600 }}>{t.paymentMode || '—'}</td>
                                            <td style={{ padding: '7px 10px', color: '#475569' }}>
                                              {t.referenceNo && <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#0f172a' }}>{t.referenceNo}</div>}
                                              {t.note && <div style={{ fontSize: 11, color: '#64748b' }}>{t.note}</div>}
                                              {!t.referenceNo && !t.note && <span style={{ color: '#94a3b8' }}>—</span>}
                                            </td>
                                            <td style={{ padding: '7px 10px', color: '#475569' }}>{t.recordedBy || 'System'}</td>
                                            <td style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 800, color: t.inPeriod ? '#059669' : '#64748b', whiteSpace: 'nowrap' }}>
                                              {formatINR(t.amount)}
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Eligible Leads Breakdown Modal (click lead to expand all transactions) */}
      {eligibleLeadsPopup && (
        <div
          className="modal-overlay"
          style={{ zIndex: 1300 }}
          onClick={() => {
            setEligibleLeadsPopup(null)
            setExpandedEligibleLeadId(null)
          }}
        >
          <div
            className="modal-card"
            style={{ maxWidth: 660, width: '95%', maxHeight: '84vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
            onClick={e => e.stopPropagation()}
          >
            <div className="modal-header" style={{ background: '#0f172a', color: '#fff', padding: '12px 16px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>
                  Eligible Leads — {eligibleLeadsPopup.name}
                </h3>
                <div style={{ fontSize: 11, opacity: 0.85, marginTop: 2 }}>
                  Total Eligible Amt: <strong>{formatINR(eligibleLeadsPopup.eligibleAmount)}</strong> ({eligibleLeadsPopup.leads.length} lead{eligibleLeadsPopup.leads.length === 1 ? '' : 's'}) • Click a lead to view all transactions
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEligibleLeadsPopup(null)
                  setExpandedEligibleLeadId(null)
                }}
                style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer', padding: 4 }}
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: 0, overflowY: 'auto', flex: 1 }}>
              {eligibleLeadsPopup.leads.length === 0 ? (
                <div style={{ padding: 28, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
                  No eligible leads (≥ {formatINR(config.thresholdAmount)}) recorded in this period.
                </div>
              ) : (
                <table className="leads-table" style={{ width: '100%' }}>
                  <thead>
                    <tr>
                      <th>Lead</th>
                      <th>Paid Date</th>
                      <th style={{ textAlign: 'right' }}>Paid Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {eligibleLeadsPopup.leads.map(l => {
                      const isExpanded = expandedEligibleLeadId === l.leadId
                      const txns = Array.isArray(l.transactions) ? l.transactions : []
                      const effectiveFee = l.agreedAmount != null ? l.agreedAmount : l.courseFees
                      return (
                        <React.Fragment key={l.leadId}>
                          <tr
                            onClick={() => setExpandedEligibleLeadId(prev => (prev === l.leadId ? null : l.leadId))}
                            style={{ cursor: 'pointer', background: isExpanded ? '#f8fafc' : undefined }}
                            title="Click to show all transaction details"
                          >
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <span style={{ fontSize: 11, color: '#64748b', width: 12, display: 'inline-block' }}>
                                  {isExpanded ? '▾' : '▸'}
                                </span>
                                <div>
                                  <div style={{ fontWeight: 700, color: '#0f172a' }}>
                                    {l.fullName}
                                    <span
                                      style={{
                                        marginLeft: 6,
                                        fontSize: 10,
                                        fontWeight: 600,
                                        color: '#4f46e5',
                                        background: '#eef2ff',
                                        padding: '1px 6px',
                                        borderRadius: 99,
                                      }}
                                    >
                                      {txns.length} txn{txns.length === 1 ? '' : 's'}
                                    </span>
                                  </div>
                                  <div style={{ fontSize: 11, color: '#64748b' }}>
                                    {l.phone}
                                    {l.assignedRepName ? ` • ${l.assignedRepName}` : ''}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td style={{ fontSize: 12, color: '#475569', whiteSpace: 'nowrap' }}>
                              {l.lastPaidDate
                                ? new Date(l.lastPaidDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                                : '—'}
                            </td>
                            <td style={{ textAlign: 'right', fontWeight: 800, color: '#059669' }}>
                              {formatINR(l.periodPaid)}
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr>
                              <td colSpan={3} style={{ padding: '10px 14px 14px 28px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                                <div
                                  style={{
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    gap: 12,
                                    fontSize: 11,
                                    color: '#334155',
                                    background: '#fff',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: 8,
                                    padding: '8px 12px',
                                    marginBottom: 8,
                                  }}
                                >
                                  {l.courseProgram && (
                                    <div>
                                      <span style={{ color: '#64748b' }}>Program: </span>
                                      <strong>{l.courseProgram}</strong>
                                    </div>
                                  )}
                                  {effectiveFee != null && (
                                    <div>
                                      <span style={{ color: '#64748b' }}>Agreed Fee: </span>
                                      <strong>{formatINR(effectiveFee)}</strong>
                                    </div>
                                  )}
                                  <div>
                                    <span style={{ color: '#64748b' }}>Total Paid: </span>
                                    <strong>{formatINR(l.lifetimePaid ?? l.periodPaid)}</strong>
                                  </div>
                                  <div>
                                    <span style={{ color: '#64748b' }}>This Period: </span>
                                    <strong style={{ color: '#059669' }}>{formatINR(l.periodPaid)}</strong>
                                  </div>
                                  {l.balanceDue != null && (
                                    <div>
                                      <span style={{ color: '#64748b' }}>Balance: </span>
                                      <strong style={{ color: l.balanceDue > 0 ? '#d97706' : '#059669' }}>{formatINR(l.balanceDue)}</strong>
                                    </div>
                                  )}
                                </div>
                                {txns.length === 0 ? (
                                  <div style={{ fontSize: 12, color: '#64748b', padding: '6px 4px' }}>No itemized transaction records found.</div>
                                ) : (
                                  <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, overflow: 'hidden', background: '#fff' }}>
                                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.5 }}>
                                      <thead>
                                        <tr style={{ background: '#f1f5f9', color: '#475569', textAlign: 'left' }}>
                                          <th style={{ padding: '6px 10px', fontWeight: 700 }}>Date</th>
                                          <th style={{ padding: '6px 10px', fontWeight: 700 }}>Mode</th>
                                          <th style={{ padding: '6px 10px', fontWeight: 700 }}>Ref / Note</th>
                                          <th style={{ padding: '6px 10px', fontWeight: 700 }}>Recorded By</th>
                                          <th style={{ padding: '6px 10px', fontWeight: 700, textAlign: 'right' }}>Amount</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {txns.map((t, idx) => (
                                          <tr key={t.id || idx} style={{ borderTop: idx > 0 ? '1px solid #f1f5f9' : 'none', background: t.inPeriod ? '#fff' : '#f8fafc' }}>
                                            <td style={{ padding: '7px 10px', whiteSpace: 'nowrap', color: '#334155' }}>
                                              <div>
                                                {t.receiptDate
                                                  ? new Date(t.receiptDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                                                  : '—'}
                                              </div>
                                              <span
                                                style={{
                                                  display: 'inline-block',
                                                  marginTop: 2,
                                                  fontSize: 9.5,
                                                  fontWeight: 700,
                                                  padding: '1px 5px',
                                                  borderRadius: 4,
                                                  background: t.inPeriod ? '#dcfce7' : '#e2e8f0',
                                                  color: t.inPeriod ? '#166534' : '#475569',
                                                }}
                                              >
                                                {t.inPeriod ? 'In Period' : 'Other Period'}
                                              </span>
                                            </td>
                                            <td style={{ padding: '7px 10px', color: '#334155', fontWeight: 600 }}>{t.paymentMode || '—'}</td>
                                            <td style={{ padding: '7px 10px', color: '#475569' }}>
                                              {t.referenceNo && <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#0f172a' }}>{t.referenceNo}</div>}
                                              {t.note && <div style={{ fontSize: 11, color: '#64748b' }}>{t.note}</div>}
                                              {!t.referenceNo && !t.note && <span style={{ color: '#94a3b8' }}>—</span>}
                                            </td>
                                            <td style={{ padding: '7px 10px', color: '#475569' }}>{t.recordedBy || 'System'}</td>
                                            <td style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 800, color: t.inPeriod ? '#059669' : '#64748b', whiteSpace: 'nowrap' }}>
                                              {formatINR(t.amount)}
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      )
                    })}
                  </tbody>
                </table>
              )}
            </div>
            <div className="modal-footer" style={{ padding: '10px 16px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn-pulse-secondary"
                onClick={() => {
                  setEligibleLeadsPopup(null)
                  setExpandedEligibleLeadId(null)
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Progress / Leads Completable to Reach Incentive Modal */}
      {progressLeadsPopup && (
        <div
          className="modal-overlay"
          style={{ zIndex: 1300 }}
          onClick={() => setProgressLeadsPopup(null)}
        >
          <div
            className="modal-card"
            style={{ maxWidth: 660, width: '95%', maxHeight: '84vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
            onClick={e => e.stopPropagation()}
          >
            <div className="modal-header" style={{ background: '#0f172a', color: '#fff', padding: '12px 16px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>
                  Leads to Complete for Incentive — {progressLeadsPopup.name}
                </h3>
                <div style={{ fontSize: 11, opacity: 0.85, marginTop: 2 }}>
                  Threshold: <strong>{formatINR(config.thresholdAmount)}</strong> collected in this period • {progressLeadsPopup.leads.length} lead{progressLeadsPopup.leads.length === 1 ? '' : 's'} in pipeline to unlock
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProgressLeadsPopup(null)}
                style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer', padding: 4 }}
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: 0, overflowY: 'auto', flex: 1 }}>
              {progressLeadsPopup.leads.length === 0 ? (
                <div style={{ padding: 28, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
                  <div style={{ fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                    No pending business leads below {formatINR(config.thresholdAmount)} right now.
                  </div>
                  <div style={{ fontSize: 12 }}>
                    Move qualified leads into business stages and collect at least{' '}
                    <strong>{formatINR(config.thresholdAmount)}</strong> in this period to unlock incentive.
                  </div>
                </div>
              ) : (
                <table className="leads-table" style={{ width: '100%' }}>
                  <thead>
                    <tr>
                      <th>Lead</th>
                      <th>Paid This Period</th>
                      <th style={{ minWidth: 165 }}>Progress &amp; Needed</th>
                      <th style={{ textAlign: 'right' }}>Unlock Incentive</th>
                    </tr>
                  </thead>
                  <tbody>
                    {progressLeadsPopup.leads.map(l => {
                      const lPct = Math.min(100, Math.max(0, Number(l.progressPct) || 0))
                      return (
                        <tr key={l.leadId}>
                          <td>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>{l.fullName}</div>
                            <div style={{ fontSize: 11, color: '#64748b' }}>
                              {l.phone}
                              {l.assignedRepName ? ` • ${l.assignedRepName}` : ''}
                            </div>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 3 }}>
                              {l.leadStatus && (
                                <span style={{ fontSize: 9.5, fontWeight: 700, padding: '1px 6px', borderRadius: 4, background: '#eff6ff', color: '#1d4ed8' }}>
                                  {l.leadStatus}
                                </span>
                              )}
                              {l.courseProgram && <span style={{ fontSize: 10.5, color: '#475569' }}>{l.courseProgram}</span>}
                            </div>
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <div style={{ fontWeight: 800, color: '#0f172a', fontSize: 12.5 }}>
                              {formatINR(l.periodPaid)}
                              <span style={{ fontWeight: 500, color: '#64748b', fontSize: 11 }}> / {formatINR(config.thresholdAmount)}</span>
                            </div>
                            {l.lifetimePaid > l.periodPaid && (
                              <div style={{ fontSize: 10, color: '#64748b' }}>All-time: {formatINR(l.lifetimePaid)}</div>
                            )}
                            {l.balanceDue != null && (
                              <div style={{ fontSize: 10, color: '#d97706' }}>Fee balance: {formatINR(l.balanceDue)}</div>
                            )}
                          </td>
                          <td>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 700, marginBottom: 4 }}>
                              <span style={{ color: '#0284c7' }}>{lPct}%</span>
                              <span style={{ color: '#b45309' }}>{formatINR(l.remainingToUnlock)} more needed</span>
                            </div>
                            <div style={{ height: 7, background: '#e2e8f0', borderRadius: 99, overflow: 'hidden' }}>
                              <div
                                style={{
                                  height: '100%',
                                  width: `${lPct}%`,
                                  background: lPct >= 60 ? '#0284c7' : '#f59e0b',
                                  borderRadius: 99,
                                }}
                              />
                            </div>
                          </td>
                          <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                            <div style={{ fontWeight: 800, color: '#4f46e5', fontSize: 13 }}>+{formatINR(l.potentialUnlockIncentive || 0)}</div>
                            <div style={{ fontSize: 10, color: '#64748b' }}>on unlock</div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}
            </div>
            <div className="modal-footer" style={{ padding: '10px 16px', justifyContent: 'flex-end' }}>
              <button type="button" className="btn-pulse-secondary" onClick={() => setProgressLeadsPopup(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

