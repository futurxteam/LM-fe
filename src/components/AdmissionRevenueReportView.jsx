import React, { useState, useEffect, useCallback } from 'react'
import {
  IndianRupee,
  Download,
  RefreshCw,
  ArrowLeft,
  Calendar,
  ChevronRight,
  Users,
  TrendingUp,
} from 'lucide-react'
import { api } from '../api'
import { formatINR } from '../constants/leadLifecycle'
import InfoHint from './InfoHint'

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

export default function AdmissionRevenueReportView({
  isAdmin = true,
  isManager = false,
  onBack,
  showNotify,
}) {
  const [period, setPeriod] = useState('current_month')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [repId, setRepId] = useState('All')
  const [groupId, setGroupId] = useState('All')
  const [programName, setProgramName] = useState('All')
  const [source, setSource] = useState('All')

  const [loading, setLoading] = useState(true)
  const [data, setData] = useState(null)
  const [selectedAdvisor, setSelectedAdvisor] = useState(null)

  const loadReport = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.getAdmissionRevenueReport({
        period,
        fromDate: period === 'custom' ? fromDate : undefined,
        toDate: period === 'custom' ? toDate : undefined,
        repId: isAdmin || isManager ? repId : undefined,
        groupId: isAdmin ? groupId : undefined,
        programName,
        source,
      })
      if (res?.success) {
        setData(res)
      }
    } catch (err) {
      showNotify?.('error', err.message || 'Failed to load Admission Revenue report')
    } finally {
      setLoading(false)
    }
  }, [period, fromDate, toDate, repId, groupId, programName, source, isAdmin, isManager, showNotify])

  useEffect(() => {
    if (period === 'custom' && (!fromDate || !toDate)) return
    loadReport()
  }, [loadReport, period, fromDate, toDate])

  const kpi = data?.kpiTotals || {}
  const byAdvisor = data?.byAdvisor || []
  const monthlyTrend = data?.monthlyTrend || []
  const filters = data?.filterOptions || { counselors: [], teams: [], programs: [], sources: [] }

  const handleExportAdvisorsCsv = () => {
    downloadCsv(
      `admission-revenue-by-advisor-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Sales Advisor',
        'Group',
        'Leads Assigned',
        'Converted Count',
        'Converted Fees',
        'Converted Paid',
        'Onboarded Count',
        'Onboarded Fees',
        'Onboarded Paid',
        'Admission Count (Conv + Onb)',
        'Admission Turnover (Fees)',
        'Admission Revenue (Collected)',
        'Pending Balance',
        'Collection %',
        'Admission Rate %',
      ],
      byAdvisor.map(r => [
        r.name,
        r.groupName,
        r.totalAssigned,
        r.convertedCount,
        r.convertedTurnover,
        r.convertedRevenue,
        r.onboardedCount,
        r.onboardedTurnover,
        r.onboardedRevenue,
        r.admissionCount,
        r.admissionTurnover,
        r.admissionRevenue,
        r.pendingBalance,
        `${r.collectionRate}%`,
        `${r.admissionRate}%`,
      ])
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header + Period Presets + Filters */}
      <div className="pool-action-bar" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, width: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            {onBack && (
              <button
                type="button"
                className="btn-pulse-secondary"
                onClick={onBack}
                style={{ fontSize: 12, padding: '6px 12px', display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                <ArrowLeft size={14} />
                <span>All Reports</span>
              </button>
            )}
            <div>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 7 }}>
                <IndianRupee size={17} color="#059669" />
                <span>Sales Advisor Admission Revenue Report</span>
                <InfoHint text="Calculation: Sum of Converted Business + Onboarded Business per Sales Advisor." align="left" />
              </h3>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {[
              { id: 'today', label: 'Today' },
              { id: 'this_week', label: 'This Week' },
              { id: 'current_month', label: 'This Month' },
              { id: 'last_month', label: 'Last Month' },
              { id: 'till_date', label: 'Till Date' },
              { id: 'custom', label: 'Custom' },
            ].map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPeriod(p.id)
                  setSelectedAdvisor(null)
                }}
                style={{
                  padding: '5px 10px',
                  borderRadius: 6,
                  fontSize: 12,
                  fontWeight: 700,
                  border: period === p.id ? '1px solid #059669' : '1px solid #cbd5e1',
                  background: period === p.id ? '#059669' : '#ffffff',
                  color: period === p.id ? '#ffffff' : '#334155',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <Calendar size={12} />
                <span>{p.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Filter Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', width: '100%' }}>
          {period === 'custom' && (
            <>
              <input
                type="date"
                value={fromDate}
                onChange={e => setFromDate(e.target.value)}
                style={{ padding: '5px 8px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1' }}
              />
              <span style={{ fontSize: 12, color: '#64748b' }}>to</span>
              <input
                type="date"
                value={toDate}
                onChange={e => setToDate(e.target.value)}
                style={{ padding: '5px 8px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1' }}
              />
            </>
          )}

          {isAdmin && (
            <select
              value={groupId}
              onChange={e => {
                setGroupId(e.target.value)
                setSelectedAdvisor(null)
              }}
              style={{ padding: '5px 8px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1' }}
            >
              <option value="All">All Groups</option>
              {(filters.teams || []).map(t => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          )}

          {(isAdmin || isManager) && (
            <select
              value={repId}
              onChange={e => {
                setRepId(e.target.value)
                setSelectedAdvisor(null)
              }}
              style={{ padding: '5px 8px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1' }}
            >
              <option value="All">All Sales Advisors</option>
              {(filters.counselors || []).map(c => (
                <option key={c.id} value={c.id}>{c.name}{c.active === false ? ' (Disabled)' : ''}</option>
              ))}
            </select>
          )}

          <select
            value={programName}
            onChange={e => {
              setProgramName(e.target.value)
              setSelectedAdvisor(null)
            }}
            style={{ padding: '5px 8px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1' }}
          >
            <option value="All">All Programs</option>
            {(filters.programs || []).map(p => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>

          <select
            value={source}
            onChange={e => {
              setSource(e.target.value)
              setSelectedAdvisor(null)
            }}
            style={{ padding: '5px 8px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1' }}
          >
            <option value="All">All Sources</option>
            {(filters.sources || []).map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <button
            type="button"
            className="btn-pulse-secondary"
            onClick={loadReport}
            style={{ marginLeft: 'auto', fontSize: 12, padding: '5px 10px', display: 'inline-flex', alignItems: 'center', gap: 5 }}
          >
            <RefreshCw size={12} /> Refresh
          </button>
          <button
            type="button"
            className="btn-pulse-secondary"
            onClick={handleExportAdvisorsCsv}
            style={{ fontSize: 12, padding: '5px 10px', display: 'inline-flex', alignItems: 'center', gap: 5 }}
          >
            <Download size={12} /> Export CSV
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: 12 }}>
        <div className="template-card" style={{ padding: 15, borderTop: '3px solid #059669' }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: '#047857', display: 'flex', alignItems: 'center' }}>
            <span>ADMISSION REVENUE</span>
            <InfoHint text="Total collected payment across Converted + Onboarded admissions." size={12} color="#047857" align="left" />
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#059669', marginTop: 4 }}>
            {formatINR(kpi.admissionRevenue || 0)}
          </div>
          <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
            Collection Rate: <strong>{kpi.collectionRate || 0}%</strong>
          </div>
        </div>

        <div className="template-card" style={{ padding: 15, borderTop: '3px solid #0284c7' }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: '#0369a1', display: 'flex', alignItems: 'center' }}>
            <span>ADMISSION TURNOVER</span>
            <InfoHint text="Total Course Fees across Converted + Onboarded admissions." size={12} />
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#0f172a', marginTop: 4 }}>
            {formatINR(kpi.admissionTurnover || 0)}
          </div>
          <div style={{ fontSize: 11, color: '#d97706', fontWeight: 600, marginTop: 2 }}>
            Pending: {formatINR(kpi.pendingBalance || 0)}
          </div>
        </div>

        <div className="template-card" style={{ padding: 15, borderTop: '3px solid #4f46e5' }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: '#4338ca', display: 'flex', alignItems: 'center' }}>
            <span>TOTAL ADMISSIONS</span>
            <InfoHint text="Count of Converted + Onboarded admissions." size={12} />
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#312e81', marginTop: 4 }}>
            {kpi.admissionCount || 0}
          </div>
          <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
            {kpi.admissionRate || 0}% of {kpi.totalAssigned || 0} assigned
          </div>
        </div>

        <div className="template-card" style={{ padding: 15, borderTop: '3px solid #0e7490' }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: '#0e7490' }}>CONVERTED BUSINESS</div>
          <div style={{ fontSize: 20, fontWeight: 800, color: '#0f172a', marginTop: 4 }}>
            {kpi.convertedCount || 0} <span style={{ fontSize: 12, fontWeight: 700, color: '#059669' }}>({formatINR(kpi.convertedRevenue || 0)})</span>
          </div>
          <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
            Fees: {formatINR(kpi.convertedTurnover || 0)}
          </div>
        </div>

        <div className="template-card" style={{ padding: 15, borderTop: '3px solid #16a34a' }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: '#15803d' }}>ONBOARDED BUSINESS</div>
          <div style={{ fontSize: 20, fontWeight: 800, color: '#0f172a', marginTop: 4 }}>
            {kpi.onboardedCount || 0} <span style={{ fontSize: 12, fontWeight: 700, color: '#059669' }}>({formatINR(kpi.onboardedRevenue || 0)})</span>
          </div>
          <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
            Fees: {formatINR(kpi.onboardedTurnover || 0)}
          </div>
        </div>
      </div>

      {/* Main Content */}
      {loading ? (
        <div className="template-card" style={{ padding: 40, textAlign: 'center' }}>
          <div className="data-loader-spinner" style={{ margin: '0 auto 10px' }} />
          <div style={{ fontSize: 13, color: '#64748b' }}>Computing Admission Revenue per Sales Advisor...</div>
        </div>
      ) : selectedAdvisor ? (
        <div className="template-card">
          <div className="template-card-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button
                type="button"
                className="btn-pulse-secondary"
                onClick={() => setSelectedAdvisor(null)}
                style={{ fontSize: 12, padding: '5px 10px', display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                <ArrowLeft size={13} /> Back to Advisors
              </button>
              <h3 style={{ margin: 0 }}>
                {selectedAdvisor.name} — Admission Revenue Leads ({selectedAdvisor.leads?.length || 0})
              </h3>
            </div>
            <button
              type="button"
              className="btn-pulse-secondary"
              style={{ fontSize: 11, padding: '4px 10px', display: 'inline-flex', alignItems: 'center', gap: 5 }}
              onClick={() =>
                downloadCsv(
                  `admission-leads-${selectedAdvisor.name.replace(/\s+/g, '_')}.csv`,
                  ['Student Name', 'Phone', 'Program', 'Source', 'Milestone', 'Course Fees', 'Paid Amount', 'Pending Balance', 'Date'],
                  (selectedAdvisor.leads || []).map(l => [
                    l.fullName,
                    l.phone,
                    l.program,
                    l.source,
                    l.leadStatus,
                    l.courseFees,
                    l.paidAmount,
                    l.pendingBalance,
                    new Date(l.date).toLocaleDateString('en-IN'),
                  ])
                )
              }
            >
              <Download size={12} /> Export Advisor CSV
            </button>
          </div>
          <div className="template-card-body" style={{ padding: 0 }}>
            <div className="leads-table-container">
              <table className="leads-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Program</th>
                    <th>Source</th>
                    <th>Milestone</th>
                    <th>Course Fees</th>
                    <th>Paid (Admission Revenue)</th>
                    <th>Pending</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedAdvisor.leads || []).length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>
                        No Converted or Onboarded leads for {selectedAdvisor.name} in this period.
                      </td>
                    </tr>
                  ) : (
                    (selectedAdvisor.leads || []).map(l => (
                      <tr key={l.id}>
                        <td>
                          <div style={{ fontWeight: 700, color: '#0f172a' }}>{l.fullName}</div>
                          <div style={{ fontSize: 11, color: '#64748b' }}>{l.phone}</div>
                        </td>
                        <td style={{ fontSize: 12 }}>{l.program}</td>
                        <td style={{ fontSize: 12 }}>{l.source}</td>
                        <td>
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              padding: '3px 8px',
                              borderRadius: 99,
                              background: l.leadStatus === 'ONBOARDED BUSINESS' ? '#dcfce7' : '#e0f2fe',
                              color: l.leadStatus === 'ONBOARDED BUSINESS' ? '#166534' : '#0369a1',
                            }}
                          >
                            {l.leadStatus}
                          </span>
                        </td>
                        <td style={{ fontWeight: 700 }}>{formatINR(l.courseFees)}</td>
                        <td style={{ fontWeight: 800, color: '#059669' }}>{formatINR(l.paidAmount)}</td>
                        <td style={{ fontWeight: 600, color: l.pendingBalance > 0 ? '#d97706' : '#64748b' }}>
                          {formatINR(l.pendingBalance)}
                        </td>
                        <td style={{ fontSize: 12, color: '#64748b' }}>
                          {new Date(l.date).toLocaleDateString('en-IN')}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Per Sales Advisor Admission Revenue Table */}
          <div className="template-card">
            <div className="template-card-header">
              <h3 style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Users size={15} />
                <span>Sales Advisor Admission Revenue Breakdown</span>
                <InfoHint text="Converted Business + Onboarded Business per Sales Advisor." align="left" />
              </h3>
              <span className="header-badge">{byAdvisor.length} Advisor{byAdvisor.length === 1 ? '' : 's'}</span>
            </div>
            <div className="template-card-body" style={{ padding: 0 }}>
              <div className="leads-table-container">
                <table className="leads-table">
                  <thead>
                    <tr>
                      <th>Sales Advisor</th>
                      <th>Assigned</th>
                      <th>Converted Business</th>
                      <th>Onboarded Business</th>
                      <th>
                        Admission Revenue
                        <InfoHint text="Collected revenue, admission count & fees from Converted + Onboarded." size={12} />
                      </th>
                      <th>Collection %</th>
                      <th style={{ textAlign: 'right' }}>Leads</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byAdvisor.length === 0 ? (
                      <tr>
                        <td colSpan={7} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>
                          No advisors or admission records match the selected filters.
                        </td>
                      </tr>
                    ) : (
                      byAdvisor.map(r => (
                        <tr
                          key={r.repId}
                          onClick={() => setSelectedAdvisor(r)}
                          style={{ cursor: 'pointer' }}
                        >
                          <td>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>
                              {r.name}
                              {r.active === false && (
                                <span style={{ marginLeft: 6, fontSize: 10, padding: '1px 6px', borderRadius: 10, background: '#fee2e2', color: '#991b1b' }}>
                                  Disabled
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: 11, color: '#64748b' }}>{r.groupName} • {r.title}</div>
                          </td>
                          <td style={{ fontWeight: 700 }}>{r.totalAssigned}</td>
                          <td style={{ fontSize: 12 }}>
                            <div><strong>{r.convertedCount}</strong> lead(s)</div>
                            <div>Fees: {formatINR(r.convertedTurnover)}</div>
                            <div style={{ color: '#059669' }}>Paid: {formatINR(r.convertedRevenue)}</div>
                          </td>
                          <td style={{ fontSize: 12 }}>
                            <div><strong>{r.onboardedCount}</strong> lead(s)</div>
                            <div>Fees: {formatINR(r.onboardedTurnover)}</div>
                            <div style={{ color: '#059669' }}>Paid: {formatINR(r.onboardedRevenue)}</div>
                          </td>
                          <td style={{ fontSize: 12, background: '#f0fdf4' }}>
                            <div style={{ fontWeight: 800, fontSize: 14, color: '#059669' }}>
                              {formatINR(r.admissionRevenue)}
                            </div>
                            <div style={{ color: '#0f172a' }}>
                              <strong>{r.admissionCount}</strong> admission(s) • Fees: <strong>{formatINR(r.admissionTurnover)}</strong>
                            </div>
                            {r.pendingBalance > 0 && (
                              <div style={{ fontSize: 11, color: '#d97706', fontWeight: 600 }}>
                                Pending: {formatINR(r.pendingBalance)}
                              </div>
                            )}
                          </td>
                          <td>
                            <div style={{ fontWeight: 800, color: '#0f172a' }}>{r.collectionRate}%</div>
                            <div style={{ fontSize: 11, color: '#64748b' }}>Conv Rate: {r.admissionRate}%</div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#0284c7', fontWeight: 700, fontSize: 12 }}>
                              View <ChevronRight size={14} />
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Monthly Trend */}
          {monthlyTrend.length > 0 && (
            <div className="template-card">
              <div className="template-card-header">
                <h3 style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <TrendingUp size={15} />
                  <span>Monthly Admission Revenue Trend</span>
                  <InfoHint text="Monthly Converted + Onboarded admissions, fees, and collected revenue." align="left" />
                </h3>
              </div>
              <div className="template-card-body" style={{ padding: 0 }}>
                <div className="leads-table-container">
                  <table className="leads-table">
                    <thead>
                      <tr>
                        <th>Month</th>
                        <th>Converted</th>
                        <th>Onboarded</th>
                        <th>Total Admissions</th>
                        <th>
                          Admission Turnover
                          <InfoHint text="Total Course Fees across Converted + Onboarded." size={12} />
                        </th>
                        <th>
                          Admission Revenue
                          <InfoHint text="Total collected payment across Converted + Onboarded." size={12} />
                        </th>
                        <th>Pending Balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {monthlyTrend.map(m => (
                        <tr key={m.month}>
                          <td style={{ fontWeight: 700 }}>{m.month}</td>
                          <td>{m.convertedCount}</td>
                          <td>{m.onboardedCount}</td>
                          <td style={{ fontWeight: 700 }}>{m.admissionCount}</td>
                          <td style={{ fontWeight: 700 }}>{formatINR(m.admissionTurnover)}</td>
                          <td style={{ fontWeight: 800, color: '#059669' }}>{formatINR(m.admissionRevenue)}</td>
                          <td style={{ color: '#d97706', fontWeight: 600 }}>{formatINR(m.pendingBalance)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
