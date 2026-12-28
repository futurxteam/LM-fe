import React, { useState, useEffect } from 'react'
import {
  Download,
  RefreshCw,
  Calendar,
  IndianRupee,
  TrendingUp,
  BarChart3,
  AlertTriangle,
  ArrowLeft,
} from 'lucide-react'
import { api } from '../api'
import { formatINR } from '../constants/leadLifecycle'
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

export default function FrdReportsView({
  reportType = 'business', // 'business' | 'conversion' | 'status'
  isAdmin = true,
  onBack,
  showNotify,
}) {
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState(null)
  const [drilldownReq, setDrilldownReq] = useState(null)

  const openDrilldown = ({ title, subtitle = '', showFinancials = false, extraParams = {} }) => {
    setDrilldownReq({
      title,
      subtitle,
      showFinancials,
      params: {
        period,
        fromDate: period === 'custom' ? fromDate : '',
        toDate: period === 'custom' ? toDate : '',
        dateBasis: dateBasis === 'assignedAt' ? 'allocation' : 'creation',
        repId,
        groupId,
        programName,
        source,
        ...extraParams,
      },
    })
  }

  const [period, setPeriod] = useState('current_month') // 'current_month' | 'till_date' | 'custom'
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [dateBasis, setDateBasis] = useState('assignedAt') // 'assignedAt' | 'createdAt' | 'updatedAt'
  const [milestoneMode, setMilestoneMode] = useState('current') // 'current' | 'ever_reached'
  const [repId, setRepId] = useState('All')
  const [groupId, setGroupId] = useState('All')
  const [programName, setProgramName] = useState('All')
  const [source, setSource] = useState('All')

  const loadData = async () => {
    setLoading(true)
    try {
      const res = await api.getFrdReports({
        period,
        fromDate: period === 'custom' ? fromDate : undefined,
        toDate: period === 'custom' ? toDate : undefined,
        dateBasis,
        milestoneMode,
        repId: isAdmin ? repId : undefined,
        groupId: isAdmin ? groupId : undefined,
        programName,
        source,
      })
      setData(res)
    } catch (err) {
      showNotify?.('error', err.message || 'Failed to load report')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (period === 'custom' && (!fromDate || !toDate)) return
    loadData()
  }, [period, fromDate, toDate, dateBasis, milestoneMode, repId, groupId, programName, source])

  const kpi = data?.kpiTotals || {}
  const filters = data?.filterOptions || { counselors: [], teams: [], programs: [], sources: [] }
  const businessRows = data?.businessReport || []
  const conversionRows = data?.conversionReport || []
  const statusRows = data?.statusReport || []

  const titleMap = {
    business: 'Business Report',
    conversion: 'Lead Conversion Report',
    status: 'Lead Status Report',
  }
  const titleHintMap = {
    business: 'Tracks Leads Allocated, Lead Conversion % (excl. Non-Prospect & Non-Connect), Aggregate Business (Turnover), Qualified/Converted/Onboarded counts, Sales Revenue (Qualified + Converted + Onboarded), and Admission Revenue (Converted + Onboarded).',
    conversion: 'Compares effective allocated lead cohorts (excl. Non-Prospect & Non-Connect) with Aggregate, Qualified, Converted, Onboarded, and Business Conversion ratios.',
    status: 'Distribution of assigned leads across HOT, WARM, COLD, LOST, NON-CONNECT, NON PROSPECT & Other statuses reconciled to 100%.',
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top Bar with Back + Period Presets + Filters */}
      <div className="pool-action-bar" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, width: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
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
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: '#0f172a', display: 'inline-flex', alignItems: 'center' }}>
              <span>{titleMap[reportType] || 'Management Report'}</span>
              <InfoHint text={titleHintMap[reportType]} align="left" />
            </h3>
          </div>

          {/* Period Presets: Current Month / Till Date / Custom */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {[
              { id: 'today', label: 'Today' },
              { id: 'current_month', label: 'Current Month' },
              { id: 'till_date', label: 'Till Date / Aggregate' },
              { id: 'custom', label: 'Custom Date Range' },
            ].map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                style={{
                  padding: '5px 11px',
                  borderRadius: 6,
                  fontSize: 12,
                  fontWeight: 700,
                  border: period === p.id ? '1px solid #1b2b6b' : '1px solid #cbd5e1',
                  background: period === p.id ? '#1b2b6b' : '#ffffff',
                  color: period === p.id ? '#ffffff' : '#334155',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <Calendar size={12} />
                <span>{p.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Filter Controls Row */}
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

          <select
            value={dateBasis}
            onChange={e => setDateBasis(e.target.value)}
            style={{ padding: '5px 8px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
            title="Date basis for period cohort"
          >
            <option value="assignedAt">Date Basis: Allocation Date</option>
            <option value="createdAt">Date Basis: Lead Arrival Date</option>
            <option value="updatedAt">Date Basis: Last Status Change</option>
          </select>

          {reportType !== 'status' && (
            <select
              value={milestoneMode}
              onChange={e => setMilestoneMode(e.target.value)}
              style={{ padding: '5px 8px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
              title="Count by current status or ever-reached milestone history"
            >
              <option value="current">Mode: Current Status</option>
              <option value="ever_reached">Mode: Ever Reached Milestone</option>
            </select>
          )}

          {isAdmin && (
            <>
              <select
                value={repId}
                onChange={e => setRepId(e.target.value)}
                style={{ padding: '5px 8px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
              >
                <option value="All">All Counselors</option>
                {filters.counselors.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name}{c.active === false ? ' (Disabled)' : ''}
                  </option>
                ))}
              </select>

              <select
                value={groupId}
                onChange={e => setGroupId(e.target.value)}
                style={{ padding: '5px 8px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
              >
                <option value="All">All Teams / Groups</option>
                {filters.teams.map(t => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </>
          )}

          <select
            value={programName}
            onChange={e => setProgramName(e.target.value)}
            style={{ padding: '5px 8px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
          >
            <option value="All">All Course Programs</option>
            {filters.programs.map(p => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>

          <select
            value={source}
            onChange={e => setSource(e.target.value)}
            style={{ padding: '5px 8px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
          >
            <option value="All">All Lead Sources</option>
            {filters.sources.map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <button
            type="button"
            className="btn-pulse-secondary"
            onClick={loadData}
            style={{ fontSize: 12, padding: '5px 10px', marginLeft: 'auto' }}
          >
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: 12 }}>
        <div
          className="template-card"
          style={{ padding: 14, borderTop: '3px solid #1b2b6b', cursor: 'pointer' }}
          onClick={() => openDrilldown({ title: 'Leads Allocated — All Cohort Leads' })}
          title="Click to view all allocated leads"
        >
          <div style={{ fontSize: 10, fontWeight: 700, color: '#64748b', display: 'flex', alignItems: 'center' }}>
            <span>LEADS ALLOCATED</span>
            <InfoHint text="Total assigned leads in the selected period and filter scope." size={12} align="left" />
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', marginTop: 4 }}>{kpi.leadsAllocated || 0}</div>
        </div>

        <div
          className="template-card"
          style={{ padding: 14, borderTop: '3px solid #0284c7', cursor: 'pointer' }}
          onClick={() => openDrilldown({ title: 'Leads Converted to Business', showFinancials: true, extraParams: { bucket: 'aggregate_business' } })}
          title="Click to view converted business leads"
        >
          <div style={{ fontSize: 10, fontWeight: 700, color: '#0369a1', display: 'flex', alignItems: 'center' }}>
            <span>LEADS CONVERSION</span>
            <InfoHint text="Calculation: (Aggregate Business Counts ÷ Leads Allocated Counts) × 100" size={12} />
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#0284c7', marginTop: 4 }}>
            {kpi.aggregateConversionRatio || 0}%
          </div>
          <div style={{ fontSize: 10, color: '#64748b' }}>
            {kpi.aggregateBusinessCount || 0} of {kpi.leadsAllocated || 0} allocated
          </div>
        </div>

        <div
          className="template-card"
          style={{ padding: 14, borderTop: '3px solid #4f46e5', cursor: 'pointer' }}
          onClick={() => openDrilldown({ title: 'Aggregate Business Leads', showFinancials: true, extraParams: { bucket: 'aggregate_business' } })}
          title="Click to view all Aggregate Business leads"
        >
          <div style={{ fontSize: 10, fontWeight: 700, color: '#4338ca', display: 'flex', alignItems: 'center' }}>
            <span>AGGREGATE BUSINESS</span>
            <InfoHint text="Unique leads across Qualified + Converted + Onboarded milestones with total Course Fees turnover." size={12} />
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#4f46e5', marginTop: 4 }}>
            {kpi.aggregateBusinessCount || 0}
            <span style={{ fontSize: 12, fontWeight: 700, color: '#475569', marginLeft: 5 }}>leads</span>
          </div>
          <div style={{ fontSize: 10, color: '#475569' }}>
            Turnover: <strong>{formatINR(kpi.aggregateTurnover || 0)}</strong>
          </div>
        </div>

        <div
          className="template-card"
          style={{ padding: 14, borderTop: '3px solid #0e7490', cursor: 'pointer' }}
          onClick={() => openDrilldown({ title: 'Qualified / Converted / Onboarded Leads', showFinancials: true, extraParams: { bucket: 'aggregate_business' } })}
          title="Click to view Qualified, Converted & Onboarded leads"
        >
          <div style={{ fontSize: 10, fontWeight: 700, color: '#0e7490', display: 'flex', alignItems: 'center' }}>
            <span>QUAL / CONV / ONB</span>
            <InfoHint text="Lead counts across Qualified Business, Converted Business, and Onboarded Business." size={12} />
          </div>
          <div style={{ fontSize: 20, fontWeight: 800, color: '#0f172a', marginTop: 6 }}>
            {kpi.qualifiedCount || 0} / {kpi.convertedCount || 0} / {kpi.onboardedCount || 0}
          </div>
        </div>

        <div
          className="template-card"
          style={{ padding: 14, borderTop: '3px solid #10b981', cursor: 'pointer' }}
          onClick={() => openDrilldown({ title: 'Sales Revenue — Business Leads & Collections', showFinancials: true, extraParams: { bucket: 'sales_revenue' } })}
          title="Click to view Sales Revenue leads & payment details"
        >
          <div style={{ fontSize: 10, fontWeight: 700, color: '#047857', display: 'flex', alignItems: 'center' }}>
            <span>SALES REVENUE</span>
            <InfoHint text="Counts & collected revenue across Qualified + Converted + Onboarded leads." size={12} />
          </div>
          <div style={{ fontSize: 20, fontWeight: 800, color: '#059669', marginTop: 6 }}>{formatINR(kpi.aggregateSalesRevenue || 0)}</div>
          <div style={{ fontSize: 10, color: '#64748b' }}>
            {kpi.aggregateBusinessCount || 0} leads • Pending: {formatINR(kpi.pendingBalance || 0)}
          </div>
        </div>

        <div
          className="template-card"
          style={{ padding: 14, borderTop: '3px solid #059669', background: '#f0fdf4', cursor: 'pointer' }}
          onClick={() => openDrilldown({ title: 'Admission Revenue — Converted & Onboarded Leads', showFinancials: true, extraParams: { bucket: 'admission_revenue' } })}
          title="Click to view Admission Revenue leads & payment details"
        >
          <div style={{ fontSize: 10, fontWeight: 700, color: '#047857', display: 'flex', alignItems: 'center' }}>
            <span>ADMISSION REVENUE</span>
            <InfoHint text="Counts & collected revenue across Converted + Onboarded admissions." size={12} color="#047857" align="right" />
          </div>
          <div style={{ fontSize: 20, fontWeight: 800, color: '#059669', marginTop: 6 }}>{formatINR(kpi.admissionRevenue || 0)}</div>
          <div style={{ fontSize: 10, color: '#475569' }}>
            {kpi.admissionCount || 0} adm. • Fees: {formatINR(kpi.admissionTurnover || 0)}
          </div>
        </div>
      </div>

      {kpi.overpaidCount > 0 && (
        <div style={{ padding: '8px 14px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, fontSize: 12, color: '#991b1b', display: 'flex', alignItems: 'center', gap: 8 }}>
          <AlertTriangle size={15} />
          <span>
            <strong>{kpi.overpaidCount} business record(s)</strong> have Paid Amount exceeding Course Fees — review receipts in Master Leads.
          </span>
        </div>
      )}

      {/* Report Table Body */}
      {loading ? (
        <div className="template-card" style={{ padding: 40, textAlign: 'center' }}>
          <div className="data-loader-spinner" style={{ margin: '0 auto 10px' }} />
          <div style={{ fontSize: 13, color: '#64748b' }}>Computing report across cohort...</div>
        </div>
      ) : reportType === 'business' ? (
        <div className="template-card">
          <div className="template-card-header">
            <h3 style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <IndianRupee size={15} />
              <span>7.1 Business Report</span>
              <InfoHint text="Unique leads across Qualified, Converted, and Onboarded milestones with zero double counting." align="left" />
            </h3>
            <button
              type="button"
              className="btn-pulse-secondary"
              style={{ fontSize: 11, padding: '4px 10px' }}
              onClick={() =>
                downloadCsv(
                  `business-report-${new Date().toISOString().slice(0, 10)}.csv`,
                  [
                    'User Name', 'Leads Allocated', 'Conversion Ratio %',
                    'Aggregate Count', 'Aggregate Turnover', 'Aggregate Sales Revenue',
                    'Qualified Count', 'Qualified Turnover', 'Qualified Revenue',
                    'Converted Count', 'Converted Turnover', 'Converted Revenue',
                    'Onboarded Count', 'Onboarded Turnover', 'Onboarded Revenue',
                  ],
                  businessRows.map(r => [
                    r.userName, r.leadsAllocated, `${r.conversionRatio ?? 0}%`,
                    r.aggregateCount, r.aggregateTurnover, r.aggregateSalesRevenue,
                    r.qualifiedCount, r.qualifiedTurnover, r.qualifiedSalesRevenue,
                    r.convertedCount, r.convertedTurnover, r.convertedSalesRevenue,
                    r.onboardedCount, r.onboardedTurnover, r.onboardedSalesRevenue,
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
                    <th>User Name</th>
                    <th>Leads Allocated</th>
                    <th>
                      Conversion Ratio
                      <InfoHint text="Calculation: (Aggregate Business Counts ÷ Leads Allocated Counts) × 100" size={12} />
                    </th>
                    <th>
                      Aggregate Business
                      <InfoHint text="Unique leads across Qualified + Converted + Onboarded with Turnover & Revenue." size={12} />
                    </th>
                    <th>Qualified Business</th>
                    <th>Converted Business</th>
                    <th>Onboarded Business</th>
                  </tr>
                </thead>
                <tbody>
                  {businessRows.length === 0 ? (
                    <tr><td colSpan={7} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>No records match the selected period/filters.</td></tr>
                  ) : (
                    businessRows.map(r => (
                      <tr key={r.userId}>
                        <td>
                          <div style={{ fontWeight: 700, color: '#0f172a' }}>
                            {r.userName}
                            {r.active === false && (
                              <span style={{ marginLeft: 6, fontSize: 10, padding: '1px 6px', borderRadius: 10, background: '#fee2e2', color: '#991b1b' }}>Disabled</span>
                            )}
                          </div>
                          <div style={{ fontSize: 11, color: '#64748b' }}>{r.title}</div>
                        </td>
                        <td
                          style={{ fontWeight: 700, fontSize: 13, cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                          onClick={() => openDrilldown({ title: `${r.userName} — Leads Allocated`, extraParams: { repId: r.userId } })}
                          title="Click to view leads"
                        >
                          {r.leadsAllocated}
                        </td>
                        <td
                          style={{ fontWeight: 800, fontSize: 13, color: '#0284c7', cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                          onClick={() => openDrilldown({ title: `${r.userName} — Converted Business Leads`, showFinancials: true, extraParams: { repId: r.userId, bucket: 'aggregate_business' } })}
                          title="Click to view leads"
                        >
                          {r.conversionRatio ?? 0}%
                        </td>
                        <td
                          style={{ fontSize: 12, cursor: 'pointer' }}
                          onClick={() => openDrilldown({ title: `${r.userName} — Aggregate Business Leads`, showFinancials: true, extraParams: { repId: r.userId, bucket: 'aggregate_business' } })}
                          title="Click to view Aggregate Business leads"
                        >
                          <div style={{ textDecoration: 'underline', textUnderlineOffset: 2 }}><strong>{r.aggregateCount}</strong> unique lead(s)</div>
                          <div>Turnover: <strong>{formatINR(r.aggregateTurnover)}</strong></div>
                          <div style={{ color: '#059669' }}>Revenue: <strong>{formatINR(r.aggregateSalesRevenue)}</strong></div>
                        </td>
                        <td
                          style={{ fontSize: 12, cursor: 'pointer' }}
                          onClick={() => openDrilldown({ title: `${r.userName} — Qualified Business`, showFinancials: true, extraParams: { repId: r.userId, leadStatus: 'QUALIFIED BUSINESS' } })}
                          title="Click to view Qualified Business leads"
                        >
                          <div style={{ textDecoration: 'underline', textUnderlineOffset: 2 }}><strong>{r.qualifiedCount}</strong> lead(s)</div>
                          <div>Fees: {formatINR(r.qualifiedTurnover)}</div>
                          <div style={{ color: '#059669' }}>Paid: {formatINR(r.qualifiedSalesRevenue)}</div>
                        </td>
                        <td
                          style={{ fontSize: 12, cursor: 'pointer' }}
                          onClick={() => openDrilldown({ title: `${r.userName} — Converted Business`, showFinancials: true, extraParams: { repId: r.userId, leadStatus: 'CONVERTED BUSINESS' } })}
                          title="Click to view Converted Business leads"
                        >
                          <div style={{ textDecoration: 'underline', textUnderlineOffset: 2 }}><strong>{r.convertedCount}</strong> lead(s)</div>
                          <div>Fees: {formatINR(r.convertedTurnover)}</div>
                          <div style={{ color: '#059669' }}>Paid: {formatINR(r.convertedSalesRevenue)}</div>
                        </td>
                        <td
                          style={{ fontSize: 12, cursor: 'pointer' }}
                          onClick={() => openDrilldown({ title: `${r.userName} — Onboarded Business`, showFinancials: true, extraParams: { repId: r.userId, leadStatus: 'ONBOARDED BUSINESS' } })}
                          title="Click to view Onboarded Business leads"
                        >
                          <div style={{ textDecoration: 'underline', textUnderlineOffset: 2 }}><strong>{r.onboardedCount}</strong> lead(s)</div>
                          <div>Fees: {formatINR(r.onboardedTurnover)}</div>
                          <div style={{ color: '#059669' }}>Paid: {formatINR(r.onboardedSalesRevenue)}</div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : reportType === 'conversion' ? (
        <div className="template-card">
          <div className="template-card-header">
            <h3 style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <TrendingUp size={15} />
              <span>7.2 Lead Conversion Report</span>
              <InfoHint text="Uses consistent assigned lead cohort denominator for Lead Conversion and Aggregate Business denominator for Business Conversion." align="left" />
            </h3>
            <button
              type="button"
              className="btn-pulse-secondary"
              style={{ fontSize: 11, padding: '4px 10px' }}
              onClick={() =>
                downloadCsv(
                  `lead-conversion-report-${new Date().toISOString().slice(0, 10)}.csv`,
                  ['User', 'Leads Allocated', 'Aggregate Count', 'Lead Conversion %', 'Business Conversion %', 'Qualified Count', 'Qualified %', 'Converted Count', 'Converted %', 'Onboarded Count', 'Onboarded %'],
                  conversionRows.map(r => [
                    r.userName, r.leadsAllocated,
                    r.aggregateCount, `${r.aggregateRatio}%`,
                    `${r.businessConversionRatio ?? 0}%`,
                    r.qualifiedCount, `${r.qualifiedRatio}%`,
                    r.convertedCount, `${r.convertedRatio}%`,
                    r.onboardedCount, `${r.onboardedRatio}%`,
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
                    <th>User</th>
                    <th>Leads Allocated</th>
                    <th>
                      Lead Conversion
                      <InfoHint text="Calculation: (Aggregate Business Counts ÷ Leads Allocated Counts) × 100" size={12} />
                    </th>
                    <th>
                      Business Conversion
                      <InfoHint text="Calculation: (Onboarded Counts ÷ Aggregate Business Counts) × 100" size={12} />
                    </th>
                    <th>Qualified</th>
                    <th>Converted</th>
                    <th>Onboarded</th>
                  </tr>
                </thead>
                <tbody>
                  {conversionRows.length === 0 ? (
                    <tr><td colSpan={7} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>No conversion records for this period.</td></tr>
                  ) : (
                    conversionRows.map(r => (
                      <tr key={r.userId}>
                        <td>
                          <div style={{ fontWeight: 700, color: '#0f172a' }}>
                            {r.userName}
                            {r.active === false && (
                              <span style={{ marginLeft: 6, fontSize: 10, padding: '1px 6px', borderRadius: 10, background: '#fee2e2', color: '#991b1b' }}>Disabled</span>
                            )}
                          </div>
                          <div style={{ fontSize: 11, color: '#64748b' }}>{r.title}</div>
                        </td>
                        <td
                          style={{ fontWeight: 700, cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                          onClick={() => openDrilldown({ title: `${r.userName} — Leads Allocated`, extraParams: { repId: r.userId } })}
                          title="Click to view allocated leads"
                        >
                          {r.leadsAllocated}
                        </td>
                        <td
                          style={{ cursor: 'pointer' }}
                          onClick={() => openDrilldown({ title: `${r.userName} — Aggregate Business Leads`, showFinancials: true, extraParams: { repId: r.userId, bucket: 'aggregate_business' } })}
                          title="Click to view business leads"
                        >
                          <strong style={{ color: '#1b2b6b', textDecoration: 'underline', textUnderlineOffset: 2 }}>{r.aggregateCount}</strong>{' '}
                          <span style={{ fontSize: 11, color: '#0369a1', fontWeight: 700 }}>({r.aggregateRatio}%)</span>
                        </td>
                        <td
                          style={{ cursor: 'pointer' }}
                          onClick={() => openDrilldown({ title: `${r.userName} — Onboarded Business Leads`, showFinancials: true, extraParams: { repId: r.userId, leadStatus: 'ONBOARDED BUSINESS' } })}
                          title="Click to view Onboarded Business leads"
                        >
                          <strong style={{ color: '#0e7490', textDecoration: 'underline', textUnderlineOffset: 2 }}>{r.businessConversionRatio ?? 0}%</strong>{' '}
                          <span style={{ fontSize: 11, color: '#64748b' }}>({r.onboardedCount}/{r.aggregateCount})</span>
                        </td>
                        <td
                          style={{ cursor: 'pointer' }}
                          onClick={() => openDrilldown({ title: `${r.userName} — Qualified Business`, showFinancials: true, extraParams: { repId: r.userId, leadStatus: 'QUALIFIED BUSINESS' } })}
                          title="Click to view Qualified leads"
                        >
                          <strong style={{ textDecoration: 'underline', textUnderlineOffset: 2 }}>{r.qualifiedCount}</strong>{' '}
                          <span style={{ fontSize: 11, color: '#0e7490', fontWeight: 600 }}>({r.qualifiedRatio}%)</span>
                        </td>
                        <td
                          style={{ cursor: 'pointer' }}
                          onClick={() => openDrilldown({ title: `${r.userName} — Converted Business`, showFinancials: true, extraParams: { repId: r.userId, leadStatus: 'CONVERTED BUSINESS' } })}
                          title="Click to view Converted leads"
                        >
                          <strong style={{ textDecoration: 'underline', textUnderlineOffset: 2 }}>{r.convertedCount}</strong>{' '}
                          <span style={{ fontSize: 11, color: '#047857', fontWeight: 600 }}>({r.convertedRatio}%)</span>
                        </td>
                        <td
                          style={{ cursor: 'pointer' }}
                          onClick={() => openDrilldown({ title: `${r.userName} — Onboarded Business`, showFinancials: true, extraParams: { repId: r.userId, leadStatus: 'ONBOARDED BUSINESS' } })}
                          title="Click to view Onboarded leads"
                        >
                          <strong style={{ textDecoration: 'underline', textUnderlineOffset: 2 }}>{r.onboardedCount}</strong>{' '}
                          <span style={{ fontSize: 11, color: '#15803d', fontWeight: 700 }}>({r.onboardedRatio}%)</span>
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
        /* 7.3 Lead Status Report (Admin Only) */
        <div className="template-card">
          <div className="template-card-header">
            <h3 style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <BarChart3 size={15} />
              <span>7.3 Lead Status Report</span>
              <InfoHint text="Count and % of allocated lead cohort reconciled to 100% across all lead statuses." align="left" />
            </h3>
            <button
              type="button"
              className="btn-pulse-secondary"
              style={{ fontSize: 11, padding: '4px 10px' }}
              onClick={() =>
                downloadCsv(
                  `lead-status-report-${new Date().toISOString().slice(0, 10)}.csv`,
                  ['User', 'Leads Allocated', 'HOT', 'HOT %', 'WARM', 'WARM %', 'COLD', 'COLD %', 'LOST', 'LOST %', 'NON-CONNECT', 'NON-CONNECT %', 'NON PROSPECT', 'NON PROSPECT %', 'Other (New + Business)', 'Other %'],
                  statusRows.map(r => [
                    r.userName, r.leadsAllocated,
                    r.hotCount, `${r.hotPct}%`,
                    r.warmCount, `${r.warmPct}%`,
                    r.coldCount, `${r.coldPct}%`,
                    r.lostCount, `${r.lostPct}%`,
                    r.nonConnectCount, `${r.nonConnectPct}%`,
                    r.nonProspectCount, `${r.nonProspectPct}%`,
                    r.otherCount, `${r.otherPct}%`,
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
                    <th>User</th>
                    <th>Allocated</th>
                    <th style={{ color: '#dc2626' }}>HOT</th>
                    <th style={{ color: '#d97706' }}>WARM</th>
                    <th style={{ color: '#2563eb' }}>COLD</th>
                    <th style={{ color: '#991b1b' }}>LOST</th>
                    <th>NON-CONNECT</th>
                    <th>NON PROSPECT</th>
                    <th>Other (New &amp; Business)</th>
                  </tr>
                </thead>
                <tbody>
                  {statusRows.length === 0 ? (
                    <tr><td colSpan={9} style={{ textAlign: 'center', padding: 28, color: '#64748b' }}>No status records for this period.</td></tr>
                  ) : (
                    statusRows.map(r => (
                      <tr key={r.userId}>
                        <td>
                          <div style={{ fontWeight: 700, color: '#0f172a' }}>
                            {r.userName}
                            {r.active === false && (
                              <span style={{ marginLeft: 6, fontSize: 10, padding: '1px 6px', borderRadius: 10, background: '#fee2e2', color: '#991b1b' }}>Disabled</span>
                            )}
                          </div>
                        </td>
                        <td
                          style={{ fontWeight: 700, cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}
                          onClick={() => openDrilldown({ title: `${r.userName} — Leads Allocated`, extraParams: { repId: r.userId } })}
                        >
                          {r.leadsAllocated}
                        </td>
                        <td
                          style={{ color: '#dc2626', fontWeight: 700, cursor: 'pointer' }}
                          onClick={() => openDrilldown({ title: `${r.userName} — HOT Leads`, extraParams: { repId: r.userId, leadStatus: 'HOT' } })}
                        >
                          <span style={{ textDecoration: 'underline', textUnderlineOffset: 2 }}>{r.hotCount}</span>{' '}
                          <span style={{ fontSize: 10, fontWeight: 500 }}>({r.hotPct}%)</span>
                        </td>
                        <td
                          style={{ color: '#d97706', fontWeight: 700, cursor: 'pointer' }}
                          onClick={() => openDrilldown({ title: `${r.userName} — WARM Leads`, extraParams: { repId: r.userId, leadStatus: 'WARM' } })}
                        >
                          <span style={{ textDecoration: 'underline', textUnderlineOffset: 2 }}>{r.warmCount}</span>{' '}
                          <span style={{ fontSize: 10, fontWeight: 500 }}>({r.warmPct}%)</span>
                        </td>
                        <td
                          style={{ color: '#2563eb', fontWeight: 700, cursor: 'pointer' }}
                          onClick={() => openDrilldown({ title: `${r.userName} — COLD Leads`, extraParams: { repId: r.userId, leadStatus: 'COLD' } })}
                        >
                          <span style={{ textDecoration: 'underline', textUnderlineOffset: 2 }}>{r.coldCount}</span>{' '}
                          <span style={{ fontSize: 10, fontWeight: 500 }}>({r.coldPct}%)</span>
                        </td>
                        <td
                          style={{ color: '#991b1b', fontWeight: 700, cursor: 'pointer' }}
                          onClick={() => openDrilldown({ title: `${r.userName} — LOST Leads`, extraParams: { repId: r.userId, leadStatus: 'LOST' } })}
                        >
                          <span style={{ textDecoration: 'underline', textUnderlineOffset: 2 }}>{r.lostCount}</span>{' '}
                          <span style={{ fontSize: 10, fontWeight: 500 }}>({r.lostPct}%)</span>
                        </td>
                        <td
                          style={{ cursor: 'pointer' }}
                          onClick={() => openDrilldown({ title: `${r.userName} — NON-CONNECT Leads`, extraParams: { repId: r.userId, leadStatus: 'NON-CONNECT' } })}
                        >
                          <span style={{ textDecoration: 'underline', textUnderlineOffset: 2 }}>{r.nonConnectCount}</span>{' '}
                          <span style={{ fontSize: 10, color: '#64748b' }}>({r.nonConnectPct}%)</span>
                        </td>
                        <td
                          style={{ cursor: 'pointer' }}
                          onClick={() => openDrilldown({ title: `${r.userName} — NON PROSPECT Leads`, extraParams: { repId: r.userId, leadStatus: 'NON PROSPECT' } })}
                        >
                          <span style={{ textDecoration: 'underline', textUnderlineOffset: 2 }}>{r.nonProspectCount}</span>{' '}
                          <span style={{ fontSize: 10, color: '#64748b' }}>({r.nonProspectPct}%)</span>
                        </td>
                        <td
                          style={{ cursor: 'pointer' }}
                          onClick={() => openDrilldown({ title: `${r.userName} — Other (New & Business) Leads`, showFinancials: true, extraParams: { repId: r.userId, bucket: 'other_status' } })}
                          title="Click to view New & Business leads"
                        >
                          <span style={{ textDecoration: 'underline', textUnderlineOffset: 2 }}>{r.otherCount}</span>{' '}
                          <span style={{ fontSize: 10, color: '#64748b' }}>({r.otherPct}%)</span>
                        </td>
                      </tr>
                    ))
                  )}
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
