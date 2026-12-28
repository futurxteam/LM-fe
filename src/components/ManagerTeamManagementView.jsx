import React, { useState, useEffect, useCallback, useRef } from 'react'
import {
  Users,
  RefreshCw,
  History,
  PauseCircle,
  PlayCircle,
  CheckCircle2,
  XCircle,
  Clock,
  X,
  Search,
} from 'lucide-react'
import { api } from '../api'
import { formatINR } from '../constants/leadLifecycle'

export default function ManagerTeamManagementView({ showNotify = null }) {
  const [loading, setLoading] = useState(true)
  const [teamName, setTeamName] = useState('My Team')
  const [members, setMembers] = useState([])
  const [pauseRequests, setPauseRequests] = useState([])

  // Activity History Modal state
  const [historyModal, setHistoryModal] = useState(null) // { member, loading, data, search, page }

  // Request Pause / Resume Modal state
  const [pauseModal, setPauseModal] = useState(null) // { member, action: 'pause'|'resume', mode: 'immediate'|'scheduled', pauseStartDate, pauseEndDate, reason }
  const [submittingPause, setSubmittingPause] = useState(false)

  const showNotifyRef = useRef(showNotify)
  useEffect(() => {
    showNotifyRef.current = showNotify
  }, [showNotify])

  const loadTeam = useCallback(async () => {
    setLoading(true)
    try {
      const [teamRes, reqRes] = await Promise.all([
        api.getMyTeamUsers(),
        api.getLeadManagementRequests({ status: 'All' }),
      ])
      if (teamRes?.success) {
        setTeamName(teamRes.teamName || 'My Team')
        setMembers(teamRes.users || [])
      }
      if (reqRes?.success) {
        const onlyPauseReqs = (reqRes.requests || []).filter(
          r => r.requestType === 'USER_PAUSE' || r.requestType === 'USER_RESUME' || r.requestType === 'USER_DISABLE'
        )
        setPauseRequests(onlyPauseReqs)
      }
    } catch (err) {
      showNotifyRef.current?.('error', err.message || 'Failed to load team members')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadTeam()
  }, [loadTeam])

  const openHistory = async (member, page = 1, search = '') => {
    setHistoryModal({ member, loading: true, data: null, search, page })
    try {
      const res = await api.getUserHistory(member.id, { page, limit: 20, search })
      setHistoryModal({ member, loading: false, data: res, search, page })
    } catch (err) {
      showNotify?.('error', err.message || 'Failed to load activity history')
      setHistoryModal(null)
    }
  }

  const handleSubmitPauseRequest = async e => {
    e.preventDefault()
    if (!pauseModal) return
    if (!pauseModal.reason.trim()) {
      showNotify?.('error', 'Please enter a reason for Admin approval.')
      return
    }
    setSubmittingPause(true)
    try {
      const res = await api.submitUserPauseRequest({
        targetUserId: pauseModal.member.id,
        action: pauseModal.action,
        pauseStartDate:
          pauseModal.action === 'pause' && pauseModal.mode === 'scheduled' ? pauseModal.pauseStartDate || null : null,
        pauseEndDate:
          pauseModal.action === 'pause' && pauseModal.mode === 'scheduled' ? pauseModal.pauseEndDate || null : null,
        assignmentAction: pauseModal.action === 'disable' ? (pauseModal.assignmentAction || 'pool') : '',
        reason: pauseModal.reason.trim(),
      })
      showNotify?.('success', res.message || 'Request submitted for Admin approval.')
      setPauseModal(null)
      loadTeam()
    } catch (err) {
      showNotify?.('error', err.message || 'Failed to submit request')
    } finally {
      setSubmittingPause(false)
    }
  }

  const totalMembers = members.length
  const receivingCount = members.filter(m => m.active && m.receiveLeads && !m.effectivePaused).length
  const pausedCount = members.filter(m => m.effectivePaused).length
  const totalActiveLeads = members.reduce((s, m) => s + (m.activeCount || 0), 0)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header Bar */}
      <div
        className="template-card"
        style={{
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div>
          <div style={{ fontWeight: 800, fontSize: 15, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Users size={17} color="#4f46e5" />
            <span>Team Management — {teamName}</span>
          </div>
          <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>
            View your team counselors, inspect activity history, and request Admin approval to pause or resume lead intake.
          </div>
        </div>
        <button type="button" className="btn-pulse-secondary" style={{ fontSize: 12, padding: '6px 12px' }} onClick={loadTeam}>
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {/* Team KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 12 }}>
        <div className="template-card" style={{ padding: 14, borderTop: '3px solid #1b2b6b' }}>
          <div style={{ fontSize: 10.5, fontWeight: 700, color: '#64748b' }}>TEAM MEMBERS</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', marginTop: 4 }}>{totalMembers}</div>
        </div>
        <div className="template-card" style={{ padding: 14, borderTop: '3px solid #10b981' }}>
          <div style={{ fontSize: 10.5, fontWeight: 700, color: '#047857' }}>RECEIVING LEADS</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#059669', marginTop: 4 }}>{receivingCount}</div>
        </div>
        <div className="template-card" style={{ padding: 14, borderTop: '3px solid #f59e0b' }}>
          <div style={{ fontSize: 10.5, fontWeight: 700, color: '#b45309' }}>PAUSED</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#d97706', marginTop: 4 }}>{pausedCount}</div>
        </div>
        <div className="template-card" style={{ padding: 14, borderTop: '3px solid #4f46e5' }}>
          <div style={{ fontSize: 10.5, fontWeight: 700, color: '#4338ca' }}>ACTIVE TEAM LEADS</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#4f46e5', marginTop: 4 }}>{totalActiveLeads}</div>
        </div>
      </div>

      {/* Team Counselors Table */}
      <div className="template-card">
        <div className="template-card-header">
          <h3>My Team Counselors ({members.length})</h3>
        </div>
        <div className="template-card-body" style={{ padding: 0 }}>
          {loading ? (
            <div style={{ padding: 36, textAlign: 'center', color: '#64748b', fontSize: 13 }}>Loading team members...</div>
          ) : members.length === 0 ? (
            <div style={{ padding: 36, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
              No team members assigned to your group yet.
            </div>
          ) : (
            <div className="leads-table-container">
              <table className="leads-table">
                <thead>
                  <tr>
                    <th>Counselor</th>
                    <th>Lead Intake Status</th>
                    <th>Active (Total)</th>
                    <th>Contacted / Rate</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {members.map(m => {
                    const hasPendingReq = pauseRequests.some(
                      r => r.status === 'PENDING' && String(r.targetUserId) === String(m.id)
                    )
                    return (
                      <tr key={m.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <div
                              style={{
                                width: 34,
                                height: 34,
                                borderRadius: '50%',
                                background: '#e0e7ff',
                                color: '#3730a3',
                                fontWeight: 800,
                                fontSize: 12,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                              }}
                            >
                              {m.avatar}
                            </div>
                            <div>
                              <div style={{ fontWeight: 700, color: '#0f172a' }}>
                                {m.name}
                                {m.isSelf && (
                                  <span style={{ marginLeft: 6, fontSize: 10, padding: '1px 6px', borderRadius: 99, background: '#eef2ff', color: '#4338ca' }}>
                                    You
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: 11, color: '#64748b' }}>
                                {m.title} • {m.email}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          {!m.active ? (
                            <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 99, background: '#fee2e2', color: '#991b1b' }}>
                              Disabled
                            </span>
                          ) : !m.receiveLeads ? (
                            <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 99, background: '#f1f5f9', color: '#475569' }}>
                              Manage Only
                            </span>
                          ) : m.effectivePaused ? (
                            <div>
                              <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 99, background: '#fef3c7', color: '#92400e' }}>
                                Paused
                              </span>
                              {m.pauseReason && (
                                <div style={{ fontSize: 10.5, color: '#64748b', marginTop: 2 }}>{m.pauseReason}</div>
                              )}
                            </div>
                          ) : (
                            <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 99, background: '#dcfce7', color: '#15803d' }}>
                              Receiving Leads
                            </span>
                          )}
                          {hasPendingReq && (
                            <div style={{ fontSize: 10, color: '#4f46e5', fontWeight: 700, marginTop: 3 }}>
                              Pending Admin Approval
                            </div>
                          )}
                        </td>
                        <td style={{ fontWeight: 700, color: '#0f172a' }}>
                          {m.activeCount} <span style={{ color: '#64748b', fontWeight: 500, fontSize: 11 }}>({m.totalAssigned})</span>
                        </td>
                        <td style={{ fontSize: 12 }}>
                          <strong>{m.contactedCount}</strong>{' '}
                          <span style={{ color: '#059669', fontWeight: 700 }}>({m.contactRate}%)</span>
                        </td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <button
                            type="button"
                            className="btn-pulse-secondary"
                            style={{ fontSize: 11.5, padding: '5px 10px', marginRight: 6 }}
                            onClick={() => openHistory(m)}
                          >
                            <History size={13} /> Activity History
                          </button>
                          {m.active && m.receiveLeads && (
                            <button
                              type="button"
                              disabled={hasPendingReq}
                              onClick={() =>
                                setPauseModal({
                                  member: m,
                                  action: m.effectivePaused ? 'resume' : 'pause',
                                  mode: 'immediate',
                                  pauseStartDate: '',
                                  pauseEndDate: '',
                                  reason: '',
                                })
                              }
                              style={{
                                padding: '5px 10px',
                                borderRadius: 6,
                                border: m.effectivePaused ? '1px solid #bbf7d0' : '1px solid #fde68a',
                                background: m.effectivePaused ? '#f0fdf4' : '#fffbeb',
                                color: m.effectivePaused ? '#15803d' : '#b45309',
                                fontSize: 11.5,
                                fontWeight: 700,
                                cursor: hasPendingReq ? 'not-allowed' : 'pointer',
                                opacity: hasPendingReq ? 0.6 : 1,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                                marginRight: 6,
                              }}
                              title="Requires Admin approval"
                            >
                              {m.effectivePaused ? <PlayCircle size={13} /> : <PauseCircle size={13} />}
                              <span>{m.effectivePaused ? 'Req. Resume' : 'Req. Pause'}</span>
                            </button>
                          )}
                          {m.active && (
                            <button
                              type="button"
                              disabled={hasPendingReq}
                              onClick={() =>
                                setPauseModal({
                                  member: m,
                                  action: 'disable',
                                  mode: 'immediate',
                                  assignmentAction: 'pool',
                                  pauseStartDate: '',
                                  pauseEndDate: '',
                                  reason: '',
                                })
                              }
                              style={{
                                padding: '5px 10px',
                                borderRadius: 6,
                                border: '1px solid #fecaca',
                                background: '#fef2f2',
                                color: '#b91c1c',
                                fontSize: 11.5,
                                fontWeight: 700,
                                cursor: hasPendingReq ? 'not-allowed' : 'pointer',
                                opacity: hasPendingReq ? 0.6 : 1,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                              }}
                              title="Request Admin to disable employee & return open leads to pool"
                            >
                              <span>Req. Disable</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* My Submitted Pause / Resume Requests */}
      {pauseRequests.length > 0 && (
        <div className="template-card">
          <div className="template-card-header">
            <h3>My Pause / Resume Approval Requests ({pauseRequests.length})</h3>
          </div>
          <div className="template-card-body" style={{ padding: 0 }}>
            <div className="leads-table-container">
              <table className="leads-table">
                <thead>
                  <tr>
                    <th>Counselor</th>
                    <th>Action</th>
                    <th>Reason / Admin Note</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {pauseRequests.map(r => (
                    <tr key={r._id}>
                      <td style={{ fontWeight: 700 }}>{r.targetUserName || r.leadName}</td>
                      <td
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          color: r.requestType === 'USER_PAUSE' ? '#d97706' : r.requestType === 'USER_DISABLE' ? '#dc2626' : '#059669',
                        }}
                      >
                        {r.requestType === 'USER_PAUSE'
                          ? 'Pause Allocation'
                          : r.requestType === 'USER_DISABLE'
                          ? `Disable Account (${r.assignmentAction === 'round-robin' ? 'Round-Robin' : 'Pool'})`
                          : 'Resume Allocation'}
                      </td>
                      <td style={{ fontSize: 12 }}>
                        <div>{r.reason}</div>
                        {r.reviewNote && (
                          <div style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
                            Admin: <strong>{r.reviewNote}</strong>
                          </div>
                        )}
                      </td>
                      <td>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: 11,
                            fontWeight: 800,
                            padding: '3px 8px',
                            borderRadius: 99,
                            background: r.status === 'APPROVED' ? '#dcfce7' : r.status === 'REJECTED' ? '#fee2e2' : '#fef3c7',
                            color: r.status === 'APPROVED' ? '#15803d' : r.status === 'REJECTED' ? '#b91c1c' : '#92400e',
                          }}
                        >
                          {r.status === 'APPROVED' ? <CheckCircle2 size={12} /> : r.status === 'REJECTED' ? <XCircle size={12} /> : <Clock size={12} />}
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: COUNSELOR ACTIVITY HISTORY */}
      {historyModal && (
        <div className="modal-overlay" style={{ zIndex: 1350 }} onClick={() => setHistoryModal(null)}>
          <div
            className="modal-card"
            style={{ maxWidth: 820, width: '96%', maxHeight: '86vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
            onClick={e => e.stopPropagation()}
          >
            <div className="modal-header" style={{ background: '#0f172a', color: '#fff', padding: '12px 16px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>
                  Activity History — {historyModal.member.name}
                </h3>
                <div style={{ fontSize: 11, opacity: 0.85, marginTop: 2 }}>
                  {historyModal.member.title} • {historyModal.member.email}
                </div>
              </div>
              <button type="button" onClick={() => setHistoryModal(null)} style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            {historyModal.loading ? (
              <div style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>Loading counselor activity history...</div>
            ) : (
              <div style={{ padding: 16, overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 12 }}>
                {historyModal.data?.summary && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8 }}>
                    {[
                      { label: 'Total Leads', value: historyModal.data.summary.totalLeadsEver ?? 0, color: '#0f172a' },
                      { label: 'Active Now', value: historyModal.data.summary.currentlyActive ?? 0, color: '#0284c7' },
                      { label: 'Steps Logged', value: historyModal.data.summary.totalStepsLogged ?? 0, color: '#4f46e5' },
                      { label: 'Converted/Onb', value: (historyModal.data.summary.convertedCount || 0) + (historyModal.data.summary.onboardedCount || 0), color: '#059669' },
                      { label: 'Collected', value: formatINR(historyModal.data.summary.totalPaidCollection || 0), color: '#047857' },
                    ].map(k => (
                      <div key={k.label} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '8px 10px' }}>
                        <div style={{ fontSize: 10, fontWeight: 700, color: '#64748b' }}>{k.label}</div>
                        <div style={{ fontSize: 16, fontWeight: 800, color: k.color, marginTop: 2 }}>{k.value}</div>
                      </div>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={e => {
                    e.preventDefault()
                    openHistory(historyModal.member, 1, historyModal.search)
                  }}
                  style={{ display: 'flex', gap: 8 }}
                >
                  <div style={{ position: 'relative', flex: 1 }}>
                    <Search size={14} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                    <input
                      type="text"
                      value={historyModal.search}
                      onChange={e => setHistoryModal(prev => ({ ...prev, search: e.target.value }))}
                      placeholder="Search lead name, phone, status..."
                      style={{ width: '100%', padding: '6px 10px 6px 28px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12 }}
                    />
                  </div>
                  <button type="submit" className="btn-pulse-secondary" style={{ fontSize: 12, padding: '6px 12px' }}>
                    Search
                  </button>
                </form>

                <div className="leads-table-container" style={{ border: '1px solid #e2e8f0', borderRadius: 8 }}>
                  <table className="leads-table">
                    <thead>
                      <tr>
                        <th>Lead</th>
                        <th>Stage</th>
                        <th>Steps Logged</th>
                        <th>Paid</th>
                        <th>Updated</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(historyModal.data?.leads || []).length === 0 ? (
                        <tr><td colSpan={5} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No leads found in history.</td></tr>
                      ) : (
                        (historyModal.data?.leads || []).map(l => (
                          <tr key={l.id || l._id}>
                            <td>
                              <div style={{ fontWeight: 700, color: '#0f172a' }}>{l.fullName}</div>
                              <div style={{ fontSize: 11, color: '#64748b' }}>{l.phone} • {l.courseProgram || '—'}</div>
                            </td>
                            <td>
                              <span style={{ fontSize: 10.5, fontWeight: 700, padding: '2px 7px', borderRadius: 6, background: '#eff6ff', color: '#1d4ed8' }}>
                                {l.leadStatus}
                              </span>
                            </td>
                            <td style={{ fontWeight: 700 }}>{l.stepsByAdvisor ?? l.totalSteps ?? 0}</td>
                            <td style={{ fontWeight: 700, color: (l.paidAmount || 0) > 0 ? '#059669' : '#94a3b8' }}>
                              {formatINR(l.paidAmount || 0)}
                            </td>
                            <td style={{ fontSize: 11.5, color: '#64748b', whiteSpace: 'nowrap' }}>
                              {l.updatedAt
                                ? new Date(l.updatedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                                : '—'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="modal-footer" style={{ padding: '10px 16px', justifyContent: 'flex-end' }}>
              <button type="button" className="btn-pulse-secondary" onClick={() => setHistoryModal(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: REQUEST PAUSE / RESUME (ADMIN APPROVAL REQUIRED) */}
      {pauseModal && (
        <div className="modal-overlay" style={{ zIndex: 1350 }} onClick={() => setPauseModal(null)}>
          <div className="modal-card" style={{ maxWidth: 480, width: '94%' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header" style={{ background: '#0f172a', color: '#fff', padding: '12px 16px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 15 }}>
                  {pauseModal.action === 'pause'
                    ? 'Request Counselor Pause'
                    : pauseModal.action === 'disable'
                    ? 'Request Employee Disable'
                    : 'Request Counselor Resume'}
                </h3>
                <div style={{ fontSize: 11, opacity: 0.85, marginTop: 2 }}>
                  {pauseModal.member.name} • Requires Admin approval
                </div>
              </div>
              <button type="button" onClick={() => setPauseModal(null)} style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmitPauseRequest}>
              <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
                {pauseModal.action === 'disable' && (
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
                      Assigned Open Leads ({pauseModal.member.activeCount ?? 0} active) — Where should they go?
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {[
                        {
                          id: 'pool',
                          label: 'Return to System Pool (Unassigned)',
                          desc: 'Admin or round-robin pool can assign them later',
                        },
                        {
                          id: 'round-robin',
                          label: 'Auto Round-Robin to Active Advisors',
                          desc: 'Automatically distribute open leads evenly to active counselors',
                        },
                      ].map(opt => (
                        <label
                          key={opt.id}
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: 8,
                            padding: '8px 10px',
                            borderRadius: 8,
                            border: pauseModal.assignmentAction === opt.id ? '1.5px solid #dc2626' : '1px solid #e2e8f0',
                            background: pauseModal.assignmentAction === opt.id ? '#fef2f2' : '#fff',
                            cursor: 'pointer',
                          }}
                        >
                          <input
                            type="radio"
                            name="disableRouting"
                            checked={pauseModal.assignmentAction === opt.id}
                            onChange={() => setPauseModal(prev => ({ ...prev, assignmentAction: opt.id }))}
                            style={{ marginTop: 2 }}
                          />
                          <div>
                            <div style={{ fontSize: 12, fontWeight: 700, color: '#0f172a' }}>{opt.label}</div>
                            <div style={{ fontSize: 11, color: '#64748b' }}>{opt.desc}</div>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                {pauseModal.action === 'pause' && (
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>Pause Type</div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      {[
                        { id: 'immediate', label: 'Immediate Pause' },
                        { id: 'scheduled', label: 'Scheduled Date Range' },
                      ].map(opt => (
                        <label
                          key={opt.id}
                          style={{
                            flex: 1,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '8px 10px',
                            borderRadius: 8,
                            border: pauseModal.mode === opt.id ? '1.5px solid #4f46e5' : '1px solid #e2e8f0',
                            background: pauseModal.mode === opt.id ? '#eef2ff' : '#fff',
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          <input
                            type="radio"
                            name="pauseMode"
                            checked={pauseModal.mode === opt.id}
                            onChange={() => setPauseModal(prev => ({ ...prev, mode: opt.id }))}
                          />
                          <span>{opt.label}</span>
                        </label>
                      ))}
                    </div>
                    {pauseModal.mode === 'scheduled' && (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 10 }}>
                        <label style={{ fontSize: 11.5, fontWeight: 700 }}>
                          Start Date
                          <input
                            type="date"
                            required
                            value={pauseModal.pauseStartDate}
                            onChange={e => setPauseModal(prev => ({ ...prev, pauseStartDate: e.target.value }))}
                            style={{ width: '100%', padding: '6px 8px', marginTop: 4, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12 }}
                          />
                        </label>
                        <label style={{ fontSize: 11.5, fontWeight: 700 }}>
                          End Date (Optional)
                          <input
                            type="date"
                            value={pauseModal.pauseEndDate}
                            onChange={e => setPauseModal(prev => ({ ...prev, pauseEndDate: e.target.value }))}
                            style={{ width: '100%', padding: '6px 8px', marginTop: 4, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12 }}
                          />
                        </label>
                      </div>
                    )}
                  </div>
                )}

                <label style={{ fontSize: 12, fontWeight: 700 }}>
                  Reason for Admin Approval <span style={{ color: '#dc2626' }}>*</span>
                  <textarea
                    rows={3}
                    required
                    value={pauseModal.reason}
                    onChange={e => setPauseModal(prev => ({ ...prev, reason: e.target.value }))}
                    placeholder={
                      pauseModal.action === 'pause'
                        ? 'e.g. On leave, training, high active backlog...'
                        : pauseModal.action === 'disable'
                        ? 'e.g. Resigned, offboarded, role ended...'
                        : 'e.g. Back from leave, ready to receive leads...'
                    }
                    style={{ width: '100%', padding: '7px 10px', marginTop: 4, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12.5 }}
                  />
                </label>
              </div>
              <div className="modal-footer" style={{ padding: '10px 16px', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn-pulse-secondary" onClick={() => setPauseModal(null)}>Cancel</button>
                <button type="submit" className="btn-pulse" disabled={submittingPause}>
                  {submittingPause ? 'Sending...' : 'Send to Admin for Approval'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

