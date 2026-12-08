import React, { useState, useEffect } from 'react'
import { X, Search } from 'lucide-react'
import { api } from '../api'
import { formatINR } from '../constants/leadLifecycle'

/**
 * Reusable Drill-Down Modal for any Report KPI card, Milestone row, Program row, or User count cell.
 * Fetches matching leads via GET /api/stats/report-leads and allows clicking any lead row to expand
 * its full transaction history.
 */
export default function ReportLeadsDrilldownModal({ request, onClose }) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [leads, setLeads] = useState([])
  const [summary, setSummary] = useState({ totalFees: 0, totalPaid: 0, totalBalance: 0 })
  const [search, setSearch] = useState('')
  const [expandedLeadId, setExpandedLeadId] = useState(null)

  useEffect(() => {
    if (!request) return
    let cancelled = false
    setLoading(true)
    setError('')
    setSearch('')
    setExpandedLeadId(null)

    api
      .getReportLeads(request.params || {})
      .then(res => {
        if (cancelled) return
        if (res?.success) {
          setLeads(res.leads || [])
          setSummary(res.summary || { totalFees: 0, totalPaid: 0, totalBalance: 0 })
        } else {
          setError(res?.message || 'Failed to load leads')
        }
      })
      .catch(err => {
        if (!cancelled) setError(err.message || 'Failed to load leads')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [request])

  if (!request) return null

  const q = search.trim().toLowerCase()
  const filtered = q
    ? leads.filter(
        l =>
          (l.fullName || '').toLowerCase().includes(q) ||
          (l.phone || '').toLowerCase().includes(q) ||
          (l.assignedRepName || '').toLowerCase().includes(q) ||
          (l.courseProgram || '').toLowerCase().includes(q) ||
          (l.leadStatus || '').toLowerCase().includes(q)
      )
    : leads

  const showFinancials = Boolean(request.showFinancials) || summary.totalFees > 0 || summary.totalPaid > 0

  return (
    <div className="modal-overlay" style={{ zIndex: 1350 }} onClick={onClose}>
      <div
        className="modal-card"
        style={{ maxWidth: 880, width: '96%', maxHeight: '86vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="modal-header" style={{ background: '#0f172a', color: '#fff', padding: '12px 16px' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>{request.title || 'Lead Breakdown'}</h3>
            <div style={{ fontSize: 11, opacity: 0.85, marginTop: 2 }}>
              {request.subtitle ? `${request.subtitle} • ` : ''}
              {loading ? 'Loading...' : `${filtered.length} lead${filtered.length === 1 ? '' : 's'}`}
              {showFinancials && !loading && (
                <span>
                  {' '}• Fees: <strong>{formatINR(summary.totalFees)}</strong> • Paid:{' '}
                  <strong>{formatINR(summary.totalPaid)}</strong> • Balance:{' '}
                  <strong>{formatINR(summary.totalBalance)}</strong>
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer', padding: 4 }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: '10px 16px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: 360 }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search lead name, phone, advisor, course..."
              style={{
                width: '100%',
                padding: '6px 10px 6px 30px',
                border: '1px solid #cbd5e1',
                borderRadius: 7,
                fontSize: 12,
                background: '#fff',
              }}
            />
          </div>
          <div style={{ fontSize: 11, color: '#64748b' }}>Click any lead row to view payment transactions</div>
        </div>

        <div style={{ padding: 0, overflowY: 'auto', flex: 1 }}>
          {loading ? (
            <div className="data-loader-container" style={{ padding: 36 }}>
              <div className="data-loader-spinner" />
              <div className="data-loader-text">Loading lead breakdown...</div>
            </div>
          ) : error ? (
            <div style={{ padding: 28, textAlign: 'center', color: '#dc2626', fontSize: 13 }}>{error}</div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: 28, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
              No matching leads found for this selection.
            </div>
          ) : (
            <table className="leads-table" style={{ width: '100%' }}>
              <thead>
                <tr>
                  <th>Lead</th>
                  <th>Advisor</th>
                  <th>Stage</th>
                  <th>Program</th>
                  {showFinancials && <th style={{ textAlign: 'right' }}>Course Fee</th>}
                  {showFinancials && <th style={{ textAlign: 'right' }}>Paid</th>}
                  {showFinancials && <th style={{ textAlign: 'right' }}>Balance</th>}
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(l => {
                  const isExpanded = expandedLeadId === l.leadId
                  const txns = Array.isArray(l.transactions) ? l.transactions : []
                  const dt = l.assignedAt || l.createdTime
                  return (
                    <React.Fragment key={l.leadId}>
                      <tr
                        onClick={() => setExpandedLeadId(prev => (prev === l.leadId ? null : l.leadId))}
                        style={{ cursor: 'pointer', background: isExpanded ? '#f8fafc' : undefined }}
                        title="Click to view payment transactions"
                      >
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ fontSize: 11, color: '#64748b', width: 12, display: 'inline-block' }}>
                              {isExpanded ? '▾' : '▸'}
                            </span>
                            <div>
                              <div style={{ fontWeight: 700, color: '#0f172a' }}>
                                {l.fullName}
                                {txns.length > 0 && (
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
                                )}
                              </div>
                              <div style={{ fontSize: 11, color: '#64748b' }}>
                                {l.phone}
                                {l.source ? ` • ${l.source}` : ''}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td style={{ fontSize: 12, fontWeight: 600, color: '#334155' }}>{l.assignedRepName}</td>
                        <td>
                          <span
                            style={{
                              fontSize: 10.5,
                              fontWeight: 700,
                              padding: '2px 7px',
                              borderRadius: 6,
                              background: '#eff6ff',
                              color: '#1d4ed8',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {l.leadStatus}
                          </span>
                        </td>
                        <td style={{ fontSize: 12, color: '#475569' }}>{l.courseProgram || '—'}</td>
                        {showFinancials && (
                          <td style={{ textAlign: 'right', fontSize: 12, fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap' }}>
                            {l.effectiveFee != null ? formatINR(l.effectiveFee) : '—'}
                          </td>
                        )}
                        {showFinancials && (
                          <td style={{ textAlign: 'right', fontSize: 12, fontWeight: 800, color: '#059669', whiteSpace: 'nowrap' }}>
                            {formatINR(l.paidAmount)}
                          </td>
                        )}
                        {showFinancials && (
                          <td style={{ textAlign: 'right', fontSize: 12, fontWeight: 700, color: (l.balanceDue || 0) > 0 ? '#d97706' : '#64748b', whiteSpace: 'nowrap' }}>
                            {l.balanceDue != null ? formatINR(l.balanceDue) : '—'}
                          </td>
                        )}
                        <td style={{ fontSize: 11.5, color: '#64748b', whiteSpace: 'nowrap' }}>
                          {dt
                            ? new Date(dt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                            : '—'}
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr>
                          <td colSpan={showFinancials ? 8 : 5} style={{ padding: '10px 16px 14px 30px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                            {txns.length === 0 ? (
                              <div style={{ fontSize: 12, color: '#64748b' }}>No payment transactions recorded for this lead yet.</div>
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
                                      <tr key={t.id || idx} style={{ borderTop: idx > 0 ? '1px solid #f1f5f9' : 'none' }}>
                                        <td style={{ padding: '7px 10px', whiteSpace: 'nowrap', color: '#334155' }}>
                                          {t.receiptDate
                                            ? new Date(t.receiptDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                                            : '—'}
                                        </td>
                                        <td style={{ padding: '7px 10px', fontWeight: 600, color: '#334155' }}>{t.paymentMode || '—'}</td>
                                        <td style={{ padding: '7px 10px', color: '#475569' }}>
                                          {t.referenceNo && <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#0f172a' }}>{t.referenceNo}</div>}
                                          {t.note && <div style={{ fontSize: 11, color: '#64748b' }}>{t.note}</div>}
                                          {!t.referenceNo && !t.note && <span style={{ color: '#94a3b8' }}>—</span>}
                                        </td>
                                        <td style={{ padding: '7px 10px', color: '#475569' }}>{t.recordedBy || 'System'}</td>
                                        <td style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 800, color: '#059669', whiteSpace: 'nowrap' }}>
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
          <button type="button" className="btn-pulse-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

