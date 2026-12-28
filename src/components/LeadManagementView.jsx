import React, { useState, useEffect, useCallback, useRef } from 'react'
import {
  Copy,
  RefreshCw,
  Search,
  Edit3,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Sliders,
  CheckCircle2,
  XCircle,
  Clock,
  X,
  AlertTriangle,
  ShieldCheck,
  RotateCcw,
  Settings,
  Users,
  Calendar,
} from 'lucide-react'
import { api } from '../api'
import { formatINR } from '../constants/leadLifecycle'

const ALL_STATUSES = [
  'NEW LEAD',
  'NON-CONNECT',
  'NON PROSPECT',
  'HOT',
  'WARM',
  'COLD',
  'LOST',
  'QUALIFIED BUSINESS',
  'CONVERTED BUSINESS',
  'ONBOARDED BUSINESS',
]

const TERMINAL_NO_ROUTING_STATUSES = ['LOST', 'NON PROSPECT']
const BUSINESS_KEEP_PAID_STATUSES = ['CONVERTED BUSINESS', 'ONBOARDED BUSINESS']

const ROUTING_LABELS = {
  keep: 'Keep Current Advisor',
  pool: 'Return to System Pool',
  specific: 'Assign to Specific Advisor',
  'round-robin': 'Circular Round-Robin',
}

export default function LeadManagementView({
  isAdmin = false,
  salesReps = [],
  showNotify = null,
  onPendingCountChange = null,
}) {
  const [activeSection, setActiveSection] = useState('hub') // 'hub' | 'duplicates' | 'status' | 'requests'
  const [pendingCount, setPendingCount] = useState(0)

  // Duplication Management state
  const [dupMode, setDupMode] = useState('phone') // 'phone' | 'name'
  const [dupSearch, setDupSearch] = useState('')
  const [dupLoading, setDupLoading] = useState(false)
  const [dupData, setDupData] = useState({ totalGroups: 0, totalDuplicateLeads: 0, groups: [] })
  const [editDupLead, setEditDupLead] = useState(null) // { lead, fullName, phone, email, courseProgram, district, reason }
  const [deleteDupLead, setDeleteDupLead] = useState(null) // { lead, reason }
  const [submittingDup, setSubmittingDup] = useState(false)

  // Change Lead Status state
  const [statusSearch, setStatusSearch] = useState('')
  const [hasSearchedStatus, setHasSearchedStatus] = useState(false)
  const [statusLoading, setStatusLoading] = useState(false)
  const [searchResults, setSearchResults] = useState([])
  const [statusModal, setStatusModal] = useState(null) // { lead, requestedStatus, assignmentAction, targetRepId, paymentHandling, refundAmount, reason }
  const [submittingStatus, setSubmittingStatus] = useState(false)

  // Approval Requests state
  const [reqFilter, setReqFilter] = useState('PENDING') // 'All' | 'PENDING' | 'APPROVED' | 'REJECTED'
  const [reqLoading, setReqLoading] = useState(false)
  const [requests, setRequests] = useState([])
  const [reviewingId, setReviewingId] = useState(null)

  // Non-Connect Lead Recycle state (Admin)
  const [ncPoolType, setNcPoolType] = useState('non_connect') // 'non_connect' | 'cold'
  const [ncView, setNcView] = useState('pool') // 'pool' | 'recycled'
  const isColdPool = ncPoolType === 'cold'
  const poolLabel = isColdPool ? 'Cold' : 'Non-Connect'
  const poolStayAction = isColdPool ? 'stay_cold' : 'stay_non_connect'
  const [ncDatePreset, setNcDatePreset] = useState('this_month')
  const [ncFrom, setNcFrom] = useState('')
  const [ncTo, setNcTo] = useState('')
  const [ncSearch, setNcSearch] = useState('')
  const [ncRepId, setNcRepId] = useState('All')
  const [ncQualification, setNcQualification] = useState('All')
  const [ncSource, setNcSource] = useState('All')
  const [ncCampaign, setNcCampaign] = useState('All')
  const [ncPage, setNcPage] = useState(1)
  const [ncLimit, setNcLimit] = useState(20)
  const [ncLoading, setNcLoading] = useState(false)
  const [ncData, setNcData] = useState({
    leads: [],
    pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
    summary: { totalNonConnectAll: 0, eligibleAutoCount: 0, totalRecycledAll: 0, staleDays: 7 },
    filterOptions: { qualifications: [], sources: [], campaigns: [] },
  })
  const [ncSelectedIds, setNcSelectedIds] = useState([])
  const [ncRecycling, setNcRecycling] = useState(false)
  const [ncConfigModal, setNcConfigModal] = useState(null) // { enabled, staleDays, useAllAdvisors, advisorIds, excludePreviousAdvisor, activeAdvisors, lastRunAt, lastRunMessage }
  const [savingNcConfig, setSavingNcConfig] = useState(false)

  const showNotifyRef = useRef(showNotify)
  const onPendingCountChangeRef = useRef(onPendingCountChange)
  useEffect(() => {
    showNotifyRef.current = showNotify
    onPendingCountChangeRef.current = onPendingCountChange
  }, [showNotify, onPendingCountChange])

  const loadPendingCount = useCallback(async () => {
    try {
      const res = await api.getPendingLeadManagementCount()
      if (res?.success) {
        const cnt = res.pendingCount || 0
        setPendingCount(cnt)
        onPendingCountChangeRef.current?.(cnt)
      }
    } catch {
      // silent
    }
  }, [])

  useEffect(() => {
    loadPendingCount()
  }, [loadPendingCount])

  const loadDuplicates = useCallback(async () => {
    setDupLoading(true)
    try {
      const res = await api.getDuplicateLeads({ mode: dupMode, search: dupSearch })
      if (res?.success) {
        setDupData({
          totalGroups: res.totalGroups || 0,
          totalDuplicateLeads: res.totalDuplicateLeads || 0,
          groups: res.groups || [],
        })
      }
    } catch (err) {
      showNotifyRef.current?.('error', err.message || 'Failed to load duplicate leads')
    } finally {
      setDupLoading(false)
    }
  }, [dupMode, dupSearch])

  useEffect(() => {
    if (activeSection === 'duplicates') loadDuplicates()
  }, [activeSection, loadDuplicates])

  const loadSearchLeads = useCallback(
    async (qOverride = null) => {
      const qVal = String(qOverride !== null ? qOverride : statusSearch).trim()
      if (!qVal) {
        setHasSearchedStatus(false)
        setSearchResults([])
        return
      }
      setHasSearchedStatus(true)
      setStatusLoading(true)
      try {
        const res = await api.searchLeadsForManagement(qVal, 40)
        if (res?.success) {
          setSearchResults(res.leads || [])
        }
      } catch (err) {
        showNotifyRef.current?.('error', err.message || 'Failed to search leads')
      } finally {
        setStatusLoading(false)
      }
    },
    [statusSearch]
  )

  const loadRequests = useCallback(async () => {
    setReqLoading(true)
    try {
      const res = await api.getLeadManagementRequests({ status: reqFilter })
      if (res?.success) {
        setRequests(res.requests || [])
        const cnt = res.pendingCount || 0
        setPendingCount(cnt)
        onPendingCountChangeRef.current?.(cnt)
      }
    } catch (err) {
      showNotifyRef.current?.('error', err.message || 'Failed to load approval requests')
    } finally {
      setReqLoading(false)
    }
  }, [reqFilter])

  useEffect(() => {
    if (activeSection === 'requests') loadRequests()
  }, [activeSection, loadRequests])

  const loadNonConnectLeads = useCallback(async () => {
    if (!isAdmin) return
    setNcLoading(true)
    try {
      const res = await api.getNonConnectLeads({
        poolType: ncPoolType,
        view: ncView,
        datePreset: ncDatePreset,
        from: ncDatePreset === 'custom' ? ncFrom : '',
        to: ncDatePreset === 'custom' ? ncTo : '',
        search: ncSearch,
        repId: ncRepId,
        qualification: ncQualification,
        source: ncSource,
        campaignName: ncCampaign,
        page: ncPage,
        limit: ncLimit,
      })
      if (res?.success) {
        setNcData({
          leads: res.leads || [],
          pagination: res.pagination || { page: 1, limit: ncLimit, total: 0, totalPages: 1 },
          summary: res.summary || { totalNonConnectAll: 0, eligibleAutoCount: 0, totalRecycledAll: 0, staleDays: 7 },
          filterOptions: res.filterOptions || { qualifications: [], sources: [], campaigns: [] },
        })
        setNcSelectedIds([])
      }
    } catch (err) {
      showNotifyRef.current?.('error', err.message || `Failed to load ${ncPoolType === 'cold' ? 'Cold' : 'Non-Connect'} leads`)
    } finally {
      setNcLoading(false)
    }
  }, [isAdmin, ncPoolType, ncView, ncDatePreset, ncFrom, ncTo, ncSearch, ncRepId, ncQualification, ncSource, ncCampaign, ncPage, ncLimit])

  useEffect(() => {
    if (activeSection === 'recycle' && isAdmin) {
      loadNonConnectLeads()
    }
  }, [activeSection, isAdmin, loadNonConnectLeads])

  // Fetch initial Non-Connect summary badge for Admin hub card
  useEffect(() => {
    if (!isAdmin) return
    api
      .getNonConnectLeads({ view: 'pool', datePreset: 'this_month', page: 1, limit: 1 })
      .then(res => {
        if (res?.success && res.summary) {
          setNcData(prev => ({ ...prev, summary: res.summary }))
        }
      })
      .catch(() => {})
  }, [isAdmin])

  const openRecycleConfigModal = async () => {
    try {
      const res = await api.getNonConnectRecycleConfig(ncPoolType)
      if (res?.success) {
        const cfg = res.config || {}
        const ids = Array.isArray(cfg.advisorIds) ? cfg.advisorIds : []
        setNcConfigModal({
          poolType: ncPoolType,
          enabled: Boolean(cfg.enabled),
          cronTimeIst: cfg.cronTimeIst || (isColdPool ? '09:30' : '09:00'),
          staleDays: Number(cfg.staleDays) || 7,
          maxCycles: cfg.maxCycles !== undefined ? Number(cfg.maxCycles) : 3,
          afterLimitAction: cfg.afterLimitAction || poolStayAction,
          useAllAdvisors: ids.length === 0,
          advisorIds: ids,
          excludePreviousAdvisor: cfg.excludePreviousAdvisor !== false,
          activeAdvisors: res.activeAdvisors || [],
          lastRunAt: cfg.lastRunAt || null,
          lastRunRecycledCount: cfg.lastRunRecycledCount || 0,
          lastRunMode: cfg.lastRunMode || '',
          lastRunMessage: cfg.lastRunMessage || '',
        })
      }
    } catch (err) {
      showNotify?.('error', err.message || 'Failed to load recycle config')
    }
  }

  const handleSaveRecycleConfig = async e => {
    e.preventDefault()
    if (!ncConfigModal) return
    if (!ncConfigModal.useAllAdvisors && ncConfigModal.advisorIds.length === 0) {
      showNotify?.('error', 'Select at least one advisor or choose All Active Sales Advisors.')
      return
    }
    setSavingNcConfig(true)
    try {
      const targetPool = ncConfigModal.poolType || ncPoolType
      const fallbackAction = targetPool === 'cold' ? 'stay_cold' : 'stay_non_connect'
      const res = await api.saveNonConnectRecycleConfig(
        {
          enabled: ncConfigModal.enabled,
          cronTimeIst: ncConfigModal.cronTimeIst || (targetPool === 'cold' ? '09:30' : '09:00'),
          staleDays: Number(ncConfigModal.staleDays) || 7,
          maxCycles: ncConfigModal.maxCycles === '' ? 0 : Number(ncConfigModal.maxCycles),
          afterLimitAction: ncConfigModal.afterLimitAction || fallbackAction,
          advisorIds: ncConfigModal.useAllAdvisors ? [] : ncConfigModal.advisorIds,
          excludePreviousAdvisor: ncConfigModal.excludePreviousAdvisor,
        },
        targetPool
      )
      showNotify?.('success', res.message || 'Recycle configuration saved')
      setNcConfigModal(null)
      loadNonConnectLeads()
    } catch (err) {
      showNotify?.('error', err.message || 'Failed to save recycle configuration')
    } finally {
      setSavingNcConfig(false)
    }
  }

  const handleManualRecycle = async ({ leadIds = null, runAutoRule = false } = {}) => {
    if (leadIds && leadIds.length === 0) return
    const confirmMsg = leadIds
      ? `Recycle ${leadIds.length} selected ${poolLabel} lead(s) and re-allocate them to different active sales advisors as NEW LEAD?`
      : `Run Auto-Recycle now for all ${poolLabel} leads older than ${ncData.summary?.staleDays || 7} day(s)?`
    if (!window.confirm(confirmMsg)) return

    setNcRecycling(true)
    try {
      const res = await api.triggerNonConnectRecycle({ leadIds, runAutoRule }, ncPoolType)
      showNotify?.('success', res.message || `Recycled ${res.recycledCount || 0} lead(s)`)
      loadNonConnectLeads()
    } catch (err) {
      showNotify?.('error', err.message || 'Failed to recycle leads')
    } finally {
      setNcRecycling(false)
    }
  }

  const handleConfirmDupEdit = async e => {
    e.preventDefault()
    if (!editDupLead) return
    if (!isAdmin && !editDupLead.reason.trim()) {
      showNotify?.('error', 'Please enter a reason for Admin approval.')
      return
    }
    setSubmittingDup(true)
    try {
      const res = await api.submitDuplicateAction({
        action: 'update',
        leadId: editDupLead.lead.id,
        updates: {
          fullName: editDupLead.fullName,
          phone: editDupLead.phone,
          email: editDupLead.email,
          courseProgram: editDupLead.courseProgram,
          district: editDupLead.district,
        },
        reason: editDupLead.reason,
      })
      showNotify?.('success', res.message || 'Action submitted')
      setEditDupLead(null)
      loadDuplicates()
      loadPendingCount()
    } catch (err) {
      showNotify?.('error', err.message || 'Failed to update lead')
    } finally {
      setSubmittingDup(false)
    }
  }

  const handleConfirmDupDelete = async e => {
    e.preventDefault()
    if (!deleteDupLead) return
    if (!isAdmin && !deleteDupLead.reason.trim()) {
      showNotify?.('error', 'Please enter a reason for Admin approval.')
      return
    }
    setSubmittingDup(true)
    try {
      const res = await api.submitDuplicateAction({
        action: 'delete',
        leadId: deleteDupLead.lead.id,
        reason: deleteDupLead.reason,
      })
      showNotify?.('success', res.message || 'Action submitted')
      setDeleteDupLead(null)
      loadDuplicates()
      loadPendingCount()
    } catch (err) {
      showNotify?.('error', err.message || 'Failed to remove duplicate lead')
    } finally {
      setSubmittingDup(false)
    }
  }

  const handleConfirmStatusChange = async e => {
    e.preventDefault()
    if (!statusModal) return
    if (!statusModal.requestedStatus) {
      showNotify?.('error', 'Select a target status.')
      return
    }
    const isTerminalNoRouting = TERMINAL_NO_ROUTING_STATUSES.includes(statusModal.requestedStatus)
    const effectiveAssignmentAction = isTerminalNoRouting ? 'keep' : statusModal.assignmentAction
    const needsPaymentDecision =
      (statusModal.lead.paidAmount || 0) > 0 && !BUSINESS_KEEP_PAID_STATUSES.includes(statusModal.requestedStatus)

    if (effectiveAssignmentAction === 'specific' && !statusModal.targetRepId) {
      showNotify?.('error', 'Select a target sales advisor.')
      return
    }
    if (needsPaymentDecision && !['kept', 'refunded'].includes(statusModal.paymentHandling)) {
      showNotify?.('error', 'Choose whether the paid amount is Kept or Refunded/Returned.')
      return
    }
    if (!statusModal.reason.trim()) {
      showNotify?.('error', 'Please provide a reason for this status change.')
      return
    }

    setSubmittingStatus(true)
    try {
      const res = await api.submitForceStatusChange({
        leadId: statusModal.lead.id,
        requestedStatus: statusModal.requestedStatus,
        assignmentAction: effectiveAssignmentAction,
        targetRepId: effectiveAssignmentAction === 'specific' ? statusModal.targetRepId : '',
        paymentHandling: needsPaymentDecision ? statusModal.paymentHandling : 'none',
        refundAmount:
          needsPaymentDecision && statusModal.paymentHandling === 'refunded'
            ? Number(statusModal.refundAmount) || 0
            : 0,
        reason: statusModal.reason.trim(),
      })
      showNotify?.('success', res.message || 'Status change submitted')
      setStatusModal(null)
      loadSearchLeads()
      loadPendingCount()
    } catch (err) {
      showNotify?.('error', err.message || 'Failed to change lead status')
    } finally {
      setSubmittingStatus(false)
    }
  }

  const handleReviewRequest = async (reqId, decision) => {
    let reviewNote = ''
    if (decision === 'reject') {
      const input = window.prompt('Enter rejection remark (optional):', '')
      if (input === null) return
      reviewNote = input
    } else {
      if (!window.confirm('Approve and execute this Lead Management request now?')) return
    }
    setReviewingId(reqId)
    try {
      const res = await api.reviewLeadManagementRequest(reqId, { decision, reviewNote })
      showNotify?.('success', res.message || `Request ${decision}d`)
      loadRequests()
    } catch (err) {
      showNotify?.('error', err.message || 'Failed to review request')
    } finally {
      setReviewingId(null)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top Action Strip when in Hub or Sub-sections */}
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
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {activeSection !== 'hub' && (
            <button
              type="button"
              className="btn-pulse-secondary"
              style={{ fontSize: 12, padding: '5px 10px' }}
              onClick={() => setActiveSection('hub')}
            >
              <ArrowLeft size={13} /> Back to Lead Management
            </button>
          )}
          <div>
            <div style={{ fontWeight: 800, fontSize: 15, color: '#0f172a' }}>
              {activeSection === 'hub'
                ? 'Lead Management'
                : activeSection === 'duplicates'
                  ? 'Duplication Management'
                  : activeSection === 'status'
                    ? 'Change Lead Status (Force Override)'
                    : activeSection === 'recycle'
                      ? 'Lead Recycle (Non-Connect Pool)'
                      : isAdmin
                        ? 'Manager Approval Requests Queue'
                        : 'My Submitted Requests'}
            </div>
            <div style={{ fontSize: 11.5, color: '#64748b' }}>
              {isAdmin
                ? 'Admin Mode: Changes apply immediately & approve Manager requests.'
                : 'Manager Mode: Actions require Admin approval before taking effect.'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveSection('requests')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '7px 13px',
            borderRadius: 8,
            border: activeSection === 'requests' ? '1.5px solid #4f46e5' : '1px solid #cbd5e1',
            background: pendingCount > 0 ? '#eef2ff' : '#fff',
            color: pendingCount > 0 ? '#4338ca' : '#334155',
            fontSize: 12,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          <ShieldCheck size={14} />
          <span>{isAdmin ? 'Approval Requests' : 'My Requests'}</span>
          {pendingCount > 0 && (
            <span
              style={{
                background: '#dc2626',
                color: '#fff',
                fontSize: 10.5,
                fontWeight: 800,
                padding: '1px 7px',
                borderRadius: 99,
              }}
            >
              {pendingCount}
            </span>
          )}
        </button>
      </div>

      {/* HUB: 2 CARDS */}
      {activeSection === 'hub' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: 16 }}>
          <div
            className="template-card"
            onClick={() => setActiveSection('duplicates')}
            style={{
              padding: 22,
              cursor: 'pointer',
              borderTop: '4px solid #0284c7',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 14,
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 10,
                    background: '#eff6ff',
                    color: '#0284c7',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Copy size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
                    Duplication Management
                  </h3>
                  <div style={{ fontSize: 11.5, color: '#64748b' }}>Same Phone Number &amp; Similar Names</div>
                </div>
              </div>
              <p style={{ margin: 0, fontSize: 12.5, color: '#475569', lineHeight: 1.55 }}>
                Detect leads with the same phone number across the system or switch to similar names. Update lead details or remove duplicate records directly{isAdmin ? '' : ' (via Admin approval)'}.
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, borderTop: '1px solid #f1f5f9' }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: '#0284c7', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                Open Duplication Management <ArrowRight size={14} />
              </span>
            </div>
          </div>

          <div
            className="template-card"
            onClick={() => setActiveSection('status')}
            style={{
              padding: 22,
              cursor: 'pointer',
              borderTop: '4px solid #4f46e5',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 14,
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 10,
                    background: '#eef2ff',
                    color: '#4f46e5',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Sliders size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
                    Change Lead Status
                  </h3>
                  <div style={{ fontSize: 11.5, color: '#64748b' }}>Force Override, Reverse Terminal Stages &amp; Routing</div>
                </div>
              </div>
              <p style={{ margin: 0, fontSize: 12.5, color: '#475569', lineHeight: 1.55 }}>
                Search any lead by Lead ID, Name, or Phone Number to force-change or reverse status (including Lost, Non Prospect, Converted &amp; Onboarded), choose routing action, and note whether paid amount is kept or refunded.
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, borderTop: '1px solid #f1f5f9' }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: '#4f46e5', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                Open Change Lead Status <ArrowRight size={14} />
              </span>
            </div>
          </div>

          {isAdmin && (
            <div
              className="template-card"
              onClick={() => setActiveSection('recycle')}
              style={{
                padding: 22,
                cursor: 'pointer',
                borderTop: '4px solid #0d9488',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 14,
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 10,
                        background: '#f0fdfa',
                        color: '#0d9488',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <RotateCcw size={20} />
                    </div>
                    <div>
                      <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
                        Lead Recycle
                      </h3>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>Not-Connect Pool Auto &amp; Manual Re-Allocation</div>
                    </div>
                  </div>
                  {ncData.summary?.totalNonConnectAll > 0 && (
                    <span
                      style={{
                        background: '#ccfbf1',
                        color: '#0f766e',
                        fontSize: 11,
                        fontWeight: 800,
                        padding: '3px 9px',
                        borderRadius: 99,
                      }}
                    >
                      {ncData.summary.totalNonConnectAll} Not Connect
                    </span>
                  )}
                </div>
                <p style={{ margin: 0, fontSize: 12.5, color: '#475569', lineHeight: 1.55 }}>
                  Auto-reallocate stale Non-Connect leads on your daily IST schedule (default 9:00 AM IST) or manually recycle them to different active sales advisors as fresh New Leads.
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, borderTop: '1px solid #f1f5f9' }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#0d9488', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  Open Not-Connect Pool <ArrowRight size={14} />
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SECTION 1: DUPLICATION MANAGEMENT */}
      {activeSection === 'duplicates' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            className="template-card"
            style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}
          >
            <div style={{ display: 'inline-flex', gap: 6, background: '#f1f5f9', padding: 4, borderRadius: 8 }}>
              {[
                { id: 'phone', label: 'Same Phone Number' },
                { id: 'name', label: 'Similar Names' },
              ].map(m => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDupMode(m.id)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 6,
                    border: 'none',
                    background: dupMode === m.id ? '#1b2b6b' : 'transparent',
                    color: dupMode === m.id ? '#fff' : '#334155',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ position: 'relative' }}>
                <Search size={14} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input
                  type="text"
                  value={dupSearch}
                  onChange={e => setDupSearch(e.target.value)}
                  placeholder="Filter duplicates by name, phone, ID..."
                  style={{ padding: '6px 10px 6px 28px', fontSize: 12, borderRadius: 7, border: '1px solid #cbd5e1', minWidth: 230 }}
                />
              </div>
              <button type="button" className="btn-pulse-secondary" style={{ fontSize: 12, padding: '6px 10px' }} onClick={loadDuplicates}>
                <RefreshCw size={13} /> Refresh
              </button>
            </div>
          </div>

          <div style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>
            Found <strong>{dupData.totalGroups}</strong> duplicate group{dupData.totalGroups === 1 ? '' : 's'} ({dupData.totalDuplicateLeads} total leads) by{' '}
            <strong>{dupMode === 'phone' ? 'Same Phone Number' : 'Similar Names'}</strong>.
          </div>

          {dupLoading ? (
            <div className="template-card" style={{ padding: 36, textAlign: 'center' }}>
              <div className="data-loader-spinner" style={{ margin: '0 auto 10px' }} />
              <div style={{ fontSize: 13, color: '#64748b' }}>Scanning for duplicate leads...</div>
            </div>
          ) : dupData.groups.length === 0 ? (
            <div className="template-card" style={{ padding: 36, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
              No duplicate leads found under <strong>{dupMode === 'phone' ? 'Same Phone Number' : 'Similar Names'}</strong>.
            </div>
          ) : (
            dupData.groups.map(grp => (
              <div key={grp.key} className="template-card" style={{ overflow: 'hidden' }}>
                <div className="template-card-header" style={{ padding: '10px 14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <h3 style={{ margin: 0, fontSize: 13.5 }}>{grp.label}</h3>
                    <span
                      style={{
                        fontSize: 10.5,
                        fontWeight: 800,
                        padding: '2px 8px',
                        borderRadius: 99,
                        background: '#fef2f2',
                        color: '#dc2626',
                      }}
                    >
                      {grp.count} duplicates
                    </span>
                  </div>
                </div>
                <div className="template-card-body" style={{ padding: 0 }}>
                  <div className="leads-table-container">
                    <table className="leads-table">
                      <thead>
                        <tr>
                          <th>Lead ID / Name</th>
                          <th>Phone</th>
                          <th>Advisor</th>
                          <th>Stage</th>
                          <th>Course / Paid</th>
                          <th>Created</th>
                          <th style={{ textAlign: 'right' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {grp.leads.map(l => (
                          <tr key={l.id}>
                            <td>
                              <div style={{ fontWeight: 700, color: '#0f172a' }}>{l.fullName}</div>
                              <div style={{ fontSize: 10.5, color: '#64748b', fontFamily: 'monospace' }}>#{l.shortId}</div>
                            </td>
                            <td style={{ fontSize: 12, fontWeight: 600 }}>{l.phone}</td>
                            <td style={{ fontSize: 12 }}>{l.assignedTo?.repName || 'Pool (Unassigned)'}</td>
                            <td>
                              <span style={{ fontSize: 10.5, fontWeight: 700, padding: '2px 7px', borderRadius: 6, background: '#eff6ff', color: '#1d4ed8' }}>
                                {l.leadStatus}
                              </span>
                            </td>
                            <td style={{ fontSize: 12 }}>
                              <div>{l.courseProgram || '—'}</div>
                              {(l.paidAmount > 0 || l.refundedAmount > 0) && (
                                <div style={{ fontSize: 11, fontWeight: 700, color: l.paidAmount > 0 ? '#059669' : '#64748b' }}>
                                  Paid: {formatINR(l.paidAmount)}
                                  {l.refundedAmount > 0 && (
                                    <span style={{ color: '#dc2626', fontWeight: 700, marginLeft: 4 }}>
                                      (Refunded {formatINR(l.refundedAmount)})
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>
                            <td style={{ fontSize: 11.5, color: '#64748b', whiteSpace: 'nowrap' }}>
                              {l.createdTime
                                ? new Date(l.createdTime).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                                : '—'}
                            </td>
                            <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                              <button
                                type="button"
                                className="btn-pulse-secondary"
                                style={{ fontSize: 11, padding: '4px 9px', marginRight: 6 }}
                                onClick={() =>
                                  setEditDupLead({
                                    lead: l,
                                    fullName: l.fullName,
                                    phone: l.phone,
                                    email: l.email || '',
                                    courseProgram: l.courseProgram || '',
                                    district: l.district || '',
                                    reason: '',
                                  })
                                }
                              >
                                <Edit3 size={12} /> {isAdmin ? 'Update' : 'Req. Update'}
                              </button>
                              <button
                                type="button"
                                style={{
                                  fontSize: 11,
                                  padding: '4px 9px',
                                  borderRadius: 6,
                                  border: '1px solid #fecaca',
                                  background: '#fef2f2',
                                  color: '#dc2626',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                }}
                                onClick={() => setDeleteDupLead({ lead: l, reason: '' })}
                              >
                                <Trash2 size={12} /> {isAdmin ? 'Remove' : 'Req. Remove'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* SECTION 2: CHANGE LEAD STATUS */}
      {activeSection === 'status' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <form
            className="template-card"
            onSubmit={e => {
              e.preventDefault()
              loadSearchLeads()
            }}
            style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}
          >
            <div style={{ position: 'relative', flex: '1 1 280px' }}>
              <Search size={15} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                type="text"
                value={statusSearch}
                onChange={e => setStatusSearch(e.target.value)}
                placeholder="Search lead by Lead ID (e.g. #5C00F0 or full ID), Name, or Phone Number..."
                style={{ width: '100%', padding: '8px 12px 8px 34px', fontSize: 12.5, borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
            </div>
            <button type="submit" className="btn-pulse" style={{ padding: '8px 16px', fontSize: 12.5 }}>
              Search Leads
            </button>
          </form>

          {!hasSearchedStatus ? (
            <div className="template-card" style={{ padding: 36, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
              Enter a <strong>Lead ID</strong>, <strong>Name</strong>, or <strong>Phone Number</strong> above and click{' '}
              <strong>Search Leads</strong> to find the lead you want to update.
            </div>
          ) : (
          <div className="template-card">
            <div className="template-card-header">
              <h3>Matching Leads ({searchResults.length})</h3>
            </div>
            <div className="template-card-body" style={{ padding: 0 }}>
              {statusLoading ? (
                <div style={{ padding: 32, textAlign: 'center', color: '#64748b', fontSize: 13 }}>Searching leads...</div>
              ) : searchResults.length === 0 ? (
                <div style={{ padding: 32, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
                  No leads matched your search. Try Lead ID, Name, or Phone Number.
                </div>
              ) : (
                <div className="leads-table-container">
                  <table className="leads-table">
                    <thead>
                      <tr>
                        <th>Lead ID / Name</th>
                        <th>Phone</th>
                        <th>Advisor</th>
                        <th>Current Stage</th>
                        <th>Paid Amount</th>
                        <th style={{ textAlign: 'right' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {searchResults.map(l => (
                        <tr key={l.id}>
                          <td>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>{l.fullName}</div>
                            <div style={{ fontSize: 10.5, color: '#64748b', fontFamily: 'monospace' }}>
                              #{l.shortId} • {l.courseProgram || 'No program'}
                            </div>
                          </td>
                          <td style={{ fontSize: 12, fontWeight: 600 }}>{l.phone}</td>
                          <td style={{ fontSize: 12 }}>{l.assignedTo?.repName || 'System Pool'}</td>
                          <td>
                            <span style={{ fontSize: 10.5, fontWeight: 700, padding: '2px 7px', borderRadius: 6, background: '#eff6ff', color: '#1d4ed8' }}>
                              {l.leadStatus}
                            </span>
                            {l.isCycleEnded && (
                              <div style={{ fontSize: 10, color: '#64748b', marginTop: 2 }}>End of Cycle</div>
                            )}
                          </td>
                          <td style={{ fontSize: 12, fontWeight: 700, color: l.paidAmount > 0 ? '#059669' : '#94a3b8' }}>
                            {formatINR(l.paidAmount)}
                            {l.refundedAmount > 0 && (
                              <span style={{ color: '#dc2626', fontSize: 11, fontWeight: 700, marginLeft: 5 }}>
                                (Refunded {formatINR(l.refundedAmount)})
                              </span>
                            )}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <button
                              type="button"
                              className="btn-pulse"
                              style={{ fontSize: 11.5, padding: '5px 11px' }}
                              onClick={() =>
                                setStatusModal({
                                  lead: l,
                                  requestedStatus: l.leadStatus === 'LOST' || l.leadStatus === 'NON PROSPECT' ? 'HOT' : l.leadStatus,
                                  assignmentAction: 'keep',
                                  targetRepId: '',
                                  paymentHandling: l.paidAmount > 0 ? 'kept' : 'none',
                                  refundAmount: l.paidAmount || 0,
                                  reason: '',
                                })
                              }
                            >
                              <Sliders size={12} /> {isAdmin ? 'Change Status' : 'Request Change'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
          )}
        </div>
      )}

      {/* SECTION 3: APPROVAL REQUESTS QUEUE */}
      {activeSection === 'requests' && (
        <div className="template-card">
          <div className="template-card-header" style={{ flexWrap: 'wrap', gap: 10 }}>
            <h3>{isAdmin ? 'Lead Management Approval Requests' : 'My Submitted Lead Management Requests'}</h3>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {['PENDING', 'APPROVED', 'REJECTED', 'All'].map(st => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setReqFilter(st)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 99,
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: reqFilter === st ? '1.5px solid #4f46e5' : '1px solid #cbd5e1',
                    background: reqFilter === st ? '#eef2ff' : '#fff',
                    color: reqFilter === st ? '#4338ca' : '#475569',
                  }}
                >
                  {st}
                </button>
              ))}
              <button type="button" className="btn-pulse-secondary" style={{ fontSize: 11, padding: '4px 9px' }} onClick={loadRequests}>
                <RefreshCw size={12} />
              </button>
            </div>
          </div>
          <div className="template-card-body" style={{ padding: 0 }}>
            {reqLoading ? (
              <div style={{ padding: 32, textAlign: 'center', color: '#64748b', fontSize: 13 }}>Loading requests...</div>
            ) : requests.length === 0 ? (
              <div style={{ padding: 32, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
                No {reqFilter !== 'All' ? reqFilter.toLowerCase() : ''} requests found.
              </div>
            ) : (
              <div className="leads-table-container">
                <table className="leads-table">
                  <thead>
                    <tr>
                      <th>Type &amp; Lead</th>
                      <th>Requested Action / Details</th>
                      <th>Requested By</th>
                      <th>Status</th>
                      {isAdmin && <th style={{ textAlign: 'right' }}>Review</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {requests.map(r => (
                      <tr key={r._id}>
                        <td>
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 800,
                              padding: '2px 6px',
                              borderRadius: 4,
                              background:
                                r.requestType === 'DUPLICATE_DELETE'
                                  ? '#fef2f2'
                                  : r.requestType === 'DUPLICATE_UPDATE'
                                    ? '#eff6ff'
                                    : '#eef2ff',
                              color:
                                r.requestType === 'DUPLICATE_DELETE'
                                  ? '#dc2626'
                                  : r.requestType === 'DUPLICATE_UPDATE'
                                    ? '#0284c7'
                                    : '#4338ca',
                            }}
                          >
                            {r.requestType.replace('_', ' ')}
                          </span>
                          <div style={{ fontWeight: 700, color: '#0f172a', marginTop: 4 }}>{r.leadName}</div>
                          <div style={{ fontSize: 11, color: '#64748b' }}>
                            {r.leadPhone} • {r.currentAssignee || 'Pool'}
                          </div>
                        </td>
                        <td style={{ fontSize: 12 }}>
                          {r.requestType === 'STATUS_CHANGE' && (
                            <div>
                              <div>
                                <strong>{r.currentStatus}</strong> → <strong style={{ color: '#4f46e5' }}>{r.requestedStatus}</strong>
                              </div>
                              <div style={{ fontSize: 11, color: '#334155', marginTop: 2 }}>
                                Routing: <strong>{ROUTING_LABELS[r.assignmentAction] || r.assignmentAction}</strong>
                                {r.assignmentAction === 'specific' && r.targetRepName ? ` (${r.targetRepName})` : ''}
                              </div>
                              {r.originalPaidAmount > 0 && (
                                <div
                                  style={{
                                    fontSize: 11,
                                    marginTop: 2,
                                    fontWeight: 700,
                                    color: r.paymentHandling === 'refunded' ? '#dc2626' : '#059669',
                                  }}
                                >
                                  Payment ({formatINR(r.originalPaidAmount)}):{' '}
                                  {r.paymentHandling === 'refunded'
                                    ? `Refund ${formatINR(r.refundAmount)} (Net ${formatINR(Math.max(0, r.originalPaidAmount - r.refundAmount))})`
                                    : 'Kept / Retained'}
                                </div>
                              )}
                            </div>
                          )}
                          {r.requestType === 'DUPLICATE_UPDATE' && (
                            <div style={{ fontSize: 11.5 }}>
                              Edit fields: <strong>{Object.keys(r.proposedUpdates || {}).join(', ')}</strong>
                              <div style={{ color: '#475569' }}>
                                {r.proposedUpdates?.fullName ? `Name: ${r.proposedUpdates.fullName}` : ''}{' '}
                                {r.proposedUpdates?.phone ? `• Phone: ${r.proposedUpdates.phone}` : ''}
                              </div>
                            </div>
                          )}
                          {r.requestType === 'DUPLICATE_DELETE' && (
                            <div style={{ fontSize: 11.5, color: '#dc2626', fontWeight: 700 }}>
                              Permanently delete duplicate lead record
                            </div>
                          )}
                          {(r.requestType === 'USER_PAUSE' || r.requestType === 'USER_RESUME' || r.requestType === 'USER_DISABLE') && (
                            <div style={{ fontSize: 11.5 }}>
                              <strong
                                style={{
                                  color:
                                    r.requestType === 'USER_PAUSE'
                                      ? '#d97706'
                                      : r.requestType === 'USER_DISABLE'
                                      ? '#dc2626'
                                      : '#059669',
                                }}
                              >
                                {r.requestType === 'USER_PAUSE'
                                  ? 'Pause Lead Allocation'
                                  : r.requestType === 'USER_DISABLE'
                                  ? 'Disable Employee Account'
                                  : 'Resume Lead Allocation'}
                              </strong>{' '}
                              for <strong>{r.targetUserName || r.leadName}</strong>
                              {r.requestType === 'USER_DISABLE' && (
                                <div style={{ fontSize: 11, color: '#334155', marginTop: 2 }}>
                                  Open Leads Action:{' '}
                                  <strong>
                                    {r.assignmentAction === 'round-robin'
                                      ? 'Auto Round-Robin to Active Advisors'
                                      : 'Return to System Pool (Unassigned)'}
                                  </strong>
                                </div>
                              )}
                              {(r.pauseStartDate || r.pauseEndDate) && (
                                <div style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
                                  Schedule:{' '}
                                  {r.pauseStartDate ? new Date(r.pauseStartDate).toLocaleDateString('en-IN') : 'Now'} →{' '}
                                  {r.pauseEndDate ? new Date(r.pauseEndDate).toLocaleDateString('en-IN') : 'Indefinite'}
                                </div>
                              )}
                            </div>
                          )}
                          {r.reason && (
                            <div style={{ fontSize: 11, color: '#64748b', marginTop: 3 }}>
                              Reason: <em>{r.reason}</em>
                            </div>
                          )}
                          {r.reviewNote && (
                            <div style={{ fontSize: 11, color: '#0f172a', marginTop: 2 }}>
                              Admin Note: <strong>{r.reviewNote}</strong>
                            </div>
                          )}
                        </td>
                        <td style={{ fontSize: 12 }}>
                          <div style={{ fontWeight: 600 }}>{r.requestedBy?.name || 'Manager'}</div>
                          <div style={{ fontSize: 10.5, color: '#64748b' }}>
                            {r.createdAt
                              ? new Date(r.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
                              : ''}
                          </div>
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
                              background:
                                r.status === 'APPROVED' ? '#dcfce7' : r.status === 'REJECTED' ? '#fee2e2' : '#fef3c7',
                              color:
                                r.status === 'APPROVED' ? '#15803d' : r.status === 'REJECTED' ? '#b91c1c' : '#92400e',
                            }}
                          >
                            {r.status === 'APPROVED' ? <CheckCircle2 size={12} /> : r.status === 'REJECTED' ? <XCircle size={12} /> : <Clock size={12} />}
                            {r.status}
                          </span>
                        </td>
                        {isAdmin && (
                          <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                            {r.status === 'PENDING' ? (
                              <>
                                <button
                                  type="button"
                                  disabled={reviewingId === r._id}
                                  onClick={() => handleReviewRequest(r._id, 'approve')}
                                  style={{
                                    padding: '5px 10px',
                                    borderRadius: 6,
                                    border: 'none',
                                    background: '#059669',
                                    color: '#fff',
                                    fontSize: 11.5,
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    marginRight: 6,
                                  }}
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  disabled={reviewingId === r._id}
                                  onClick={() => handleReviewRequest(r._id, 'reject')}
                                  style={{
                                    padding: '5px 10px',
                                    borderRadius: 6,
                                    border: '1px solid #fecaca',
                                    background: '#fef2f2',
                                    color: '#dc2626',
                                    fontSize: 11.5,
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                  }}
                                >
                                  Reject
                                </button>
                              </>
                            ) : (
                              <span style={{ fontSize: 11, color: '#94a3b8' }}>
                                Reviewed by {r.reviewedBy?.name || 'Admin'}
                              </span>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: UPDATE DUPLICATE LEAD */}
      {editDupLead && (
        <div className="modal-overlay" style={{ zIndex: 1350 }} onClick={() => setEditDupLead(null)}>
          <div className="modal-card" style={{ maxWidth: 500, width: '94%' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header" style={{ background: '#0f172a', color: '#fff', padding: '12px 16px' }}>
              <h3 style={{ margin: 0, fontSize: 15 }}>
                {isAdmin ? 'Update Duplicate Lead' : 'Request Duplicate Lead Update'}
              </h3>
              <button type="button" onClick={() => setEditDupLead(null)} style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleConfirmDupEdit}>
              <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <label style={{ fontSize: 12, fontWeight: 700 }}>
                  Full Name
                  <input
                    type="text"
                    required
                    value={editDupLead.fullName}
                    onChange={e => setEditDupLead(prev => ({ ...prev, fullName: e.target.value }))}
                    style={{ width: '100%', padding: '7px 10px', marginTop: 4, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12.5 }}
                  />
                </label>
                <label style={{ fontSize: 12, fontWeight: 700 }}>
                  Phone Number
                  <input
                    type="text"
                    required
                    value={editDupLead.phone}
                    onChange={e => setEditDupLead(prev => ({ ...prev, phone: e.target.value }))}
                    style={{ width: '100%', padding: '7px 10px', marginTop: 4, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12.5 }}
                  />
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <label style={{ fontSize: 12, fontWeight: 700 }}>
                    Course Program
                    <input
                      type="text"
                      value={editDupLead.courseProgram}
                      onChange={e => setEditDupLead(prev => ({ ...prev, courseProgram: e.target.value }))}
                      style={{ width: '100%', padding: '7px 10px', marginTop: 4, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12.5 }}
                    />
                  </label>
                  <label style={{ fontSize: 12, fontWeight: 700 }}>
                    District
                    <input
                      type="text"
                      value={editDupLead.district}
                      onChange={e => setEditDupLead(prev => ({ ...prev, district: e.target.value }))}
                      style={{ width: '100%', padding: '7px 10px', marginTop: 4, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12.5 }}
                    />
                  </label>
                </div>
                <label style={{ fontSize: 12, fontWeight: 700 }}>
                  Reason {!isAdmin && <span style={{ color: '#dc2626' }}>*</span>}
                  <textarea
                    rows={2}
                    required={!isAdmin}
                    value={editDupLead.reason}
                    onChange={e => setEditDupLead(prev => ({ ...prev, reason: e.target.value }))}
                    placeholder={isAdmin ? 'Optional audit reason...' : 'Explain why this duplicate record should be updated...'}
                    style={{ width: '100%', padding: '7px 10px', marginTop: 4, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12.5 }}
                  />
                </label>
              </div>
              <div className="modal-footer" style={{ padding: '10px 16px', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn-pulse-secondary" onClick={() => setEditDupLead(null)}>Cancel</button>
                <button type="submit" className="btn-pulse" disabled={submittingDup}>
                  {submittingDup ? 'Submitting...' : isAdmin ? 'Save Update' : 'Send to Admin for Approval'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: REMOVE DUPLICATE LEAD */}
      {deleteDupLead && (
        <div className="modal-overlay" style={{ zIndex: 1350 }} onClick={() => setDeleteDupLead(null)}>
          <div className="modal-card" style={{ maxWidth: 460, width: '94%' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header" style={{ background: '#991b1b', color: '#fff', padding: '12px 16px' }}>
              <h3 style={{ margin: 0, fontSize: 15 }}>
                {isAdmin ? 'Remove Duplicate Lead' : 'Request Duplicate Lead Removal'}
              </h3>
              <button type="button" onClick={() => setDeleteDupLead(null)} style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleConfirmDupDelete}>
              <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontSize: 13, color: '#334155' }}>
                  Target Lead: <strong>{deleteDupLead.lead.fullName}</strong> ({deleteDupLead.lead.phone}) • Stage: <strong>{deleteDupLead.lead.leadStatus}</strong>
                </div>
                {deleteDupLead.lead.paidAmount > 0 && (
                  <div style={{ padding: '8px 10px', borderRadius: 8, background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: 12, display: 'flex', gap: 8 }}>
                    <AlertTriangle size={16} style={{ flexShrink: 0 }} />
                    <span>Warning: This lead has <strong>{formatINR(deleteDupLead.lead.paidAmount)}</strong> recorded payment! Verify before deleting.</span>
                  </div>
                )}
                <label style={{ fontSize: 12, fontWeight: 700 }}>
                  Reason {!isAdmin && <span style={{ color: '#dc2626' }}>*</span>}
                  <textarea
                    rows={2}
                    required={!isAdmin}
                    value={deleteDupLead.reason}
                    onChange={e => setDeleteDupLead(prev => ({ ...prev, reason: e.target.value }))}
                    placeholder="Reason for removing this duplicate record..."
                    style={{ width: '100%', padding: '7px 10px', marginTop: 4, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12.5 }}
                  />
                </label>
              </div>
              <div className="modal-footer" style={{ padding: '10px 16px', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn-pulse-secondary" onClick={() => setDeleteDupLead(null)}>Cancel</button>
                <button
                  type="submit"
                  disabled={submittingDup}
                  style={{ padding: '7px 14px', borderRadius: 6, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 700, fontSize: 12.5, cursor: 'pointer' }}
                >
                  {submittingDup ? 'Submitting...' : isAdmin ? 'Confirm Remove' : 'Send Removal Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: FORCE CHANGE LEAD STATUS */}
      {statusModal && (
        <div className="modal-overlay" style={{ zIndex: 1350 }} onClick={() => setStatusModal(null)}>
          <div className="modal-card" style={{ maxWidth: 560, width: '95%', maxHeight: '88vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header" style={{ background: '#0f172a', color: '#fff', padding: '12px 16px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 15 }}>
                  {isAdmin ? 'Force Change Lead Status' : 'Request Lead Status Change'}
                </h3>
                <div style={{ fontSize: 11, opacity: 0.85, marginTop: 2 }}>
                  {statusModal.lead.fullName} ({statusModal.lead.phone}) • Current: <strong>{statusModal.lead.leadStatus}</strong>
                </div>
              </div>
              <button type="button" onClick={() => setStatusModal(null)} style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleConfirmStatusChange} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
              <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#0f172a' }}>
                  Target Lead Status <span style={{ color: '#dc2626' }}>*</span>
                  <select
                    value={statusModal.requestedStatus}
                    onChange={e => {
                      const nextSt = e.target.value
                      setStatusModal(prev => ({
                        ...prev,
                        requestedStatus: nextSt,
                        assignmentAction: TERMINAL_NO_ROUTING_STATUSES.includes(nextSt) ? 'keep' : prev.assignmentAction,
                      }))
                    }}
                    style={{ width: '100%', padding: '8px 10px', marginTop: 4, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12.5, fontWeight: 600 }}
                  >
                    {ALL_STATUSES.map(st => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </label>

                {/* Show Routing / Assignment ONLY for relevant active/working statuses (hidden for LOST & NON PROSPECT) */}
                {!TERMINAL_NO_ROUTING_STATUSES.includes(statusModal.requestedStatus) && (
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#0f172a', marginBottom: 6 }}>
                      Routing / Assignment Action <span style={{ color: '#dc2626' }}>*</span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      {[
                        { id: 'keep', label: `Keep Current (${statusModal.lead.assignedTo?.repName || 'Pool'})` },
                        { id: 'pool', label: 'Return to System Pool' },
                        { id: 'specific', label: 'Assign to Specific Sales Rep' },
                        { id: 'round-robin', label: 'Assign via Round-Robin' },
                      ].map(opt => (
                        <label
                          key={opt.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 7,
                            padding: '8px 10px',
                            borderRadius: 8,
                            border: statusModal.assignmentAction === opt.id ? '1.5px solid #4f46e5' : '1px solid #e2e8f0',
                            background: statusModal.assignmentAction === opt.id ? '#eef2ff' : '#fff',
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          <input
                            type="radio"
                            name="assignmentAction"
                            checked={statusModal.assignmentAction === opt.id}
                            onChange={() => setStatusModal(prev => ({ ...prev, assignmentAction: opt.id }))}
                          />
                          <span>{opt.label}</span>
                        </label>
                      ))}
                    </div>
                    {statusModal.assignmentAction === 'specific' && (
                      <select
                        required
                        value={statusModal.targetRepId}
                        onChange={e => setStatusModal(prev => ({ ...prev, targetRepId: e.target.value }))}
                        style={{ width: '100%', padding: '7px 10px', marginTop: 8, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12.5 }}
                      >
                        <option value="">— Select Sales Advisor —</option>
                        {salesReps.map(r => (
                          <option key={r.id || r._id} value={r.id || r._id}>{r.name}</option>
                        ))}
                      </select>
                    )}
                  </div>
                )}

                {/* Payment / Refund Handling (ONLY shown if lead has paidAmount > 0 and target is not Converted/Onboarded) */}
                {(statusModal.lead.paidAmount || 0) > 0 && !BUSINESS_KEEP_PAID_STATUSES.includes(statusModal.requestedStatus) && (
                  <div style={{ padding: 12, borderRadius: 10, background: '#fffbeb', border: '1px solid #fde68a' }}>
                    <div style={{ fontSize: 12, fontWeight: 800, color: '#92400e', marginBottom: 6 }}>
                      Payment Handling — Paid Amount: {formatINR(statusModal.lead.paidAmount)} <span style={{ color: '#dc2626' }}>*</span>
                    </div>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      <label
                        style={{
                          flex: '1 1 180px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 7,
                          padding: '8px 10px',
                          borderRadius: 7,
                          border: statusModal.paymentHandling === 'kept' ? '1.5px solid #059669' : '1px solid #e2e8f0',
                          background: '#fff',
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        <input
                          type="radio"
                          name="paymentHandling"
                          checked={statusModal.paymentHandling === 'kept'}
                          onChange={() => setStatusModal(prev => ({ ...prev, paymentHandling: 'kept' }))}
                        />
                        <span>Amount Kept / Retained</span>
                      </label>
                      <label
                        style={{
                          flex: '1 1 180px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 7,
                          padding: '8px 10px',
                          borderRadius: 7,
                          border: statusModal.paymentHandling === 'refunded' ? '1.5px solid #dc2626' : '1px solid #e2e8f0',
                          background: '#fff',
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        <input
                          type="radio"
                          name="paymentHandling"
                          checked={statusModal.paymentHandling === 'refunded'}
                          onChange={() =>
                            setStatusModal(prev => ({
                              ...prev,
                              paymentHandling: 'refunded',
                              refundAmount: prev.refundAmount || prev.lead.paidAmount,
                            }))
                          }
                        />
                        <span>Amount Returned / Refunded</span>
                      </label>
                    </div>
                    {statusModal.paymentHandling === 'refunded' && (
                      <div style={{ marginTop: 8 }}>
                        <label style={{ fontSize: 11.5, fontWeight: 700, color: '#991b1b' }}>
                          Refund Amount (₹) — Max {formatINR(statusModal.lead.paidAmount)}
                          <input
                            type="number"
                            min={1}
                            max={statusModal.lead.paidAmount}
                            required
                            value={statusModal.refundAmount}
                            onChange={e => setStatusModal(prev => ({ ...prev, refundAmount: e.target.value }))}
                            style={{ width: '100%', padding: '6px 10px', marginTop: 4, borderRadius: 6, border: '1px solid #fca5a5', fontSize: 12.5 }}
                          />
                        </label>
                        <div style={{ fontSize: 11, color: '#78350f', marginTop: 4 }}>
                          Net retained after refund:{' '}
                          <strong>
                            {formatINR(Math.max(0, (statusModal.lead.paidAmount || 0) - (Number(statusModal.refundAmount) || 0)))}
                          </strong>{' '}
                          (revenues &amp; receipts will auto-reconcile).
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <label style={{ fontSize: 12, fontWeight: 700, color: '#0f172a' }}>
                  Reason / Audit Note <span style={{ color: '#dc2626' }}>*</span>
                  <textarea
                    rows={2}
                    required
                    value={statusModal.reason}
                    onChange={e => setStatusModal(prev => ({ ...prev, reason: e.target.value }))}
                    placeholder="Explain why this status change / reversal is needed..."
                    style={{ width: '100%', padding: '7px 10px', marginTop: 4, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12.5 }}
                  />
                </label>
              </div>
              <div className="modal-footer" style={{ padding: '10px 16px', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn-pulse-secondary" onClick={() => setStatusModal(null)}>Cancel</button>
                <button type="submit" className="btn-pulse" disabled={submittingStatus}>
                  {submittingStatus ? 'Submitting...' : isAdmin ? 'Force Update Status' : 'Send Request to Admin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SECTION 4: LEAD RECYCLE (NOT-CONNECT POOL + RECYCLED TRACKING) */}
      {activeSection === 'recycle' && isAdmin && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Top Sub-bar: Pool/Recycled Tabs + Config & Manual Recycle Buttons */}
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
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              {/* Pool Type Switcher: Non-Connect vs Cold */}
              <div style={{ display: 'inline-flex', gap: 4, background: '#e2e8f0', padding: 3, borderRadius: 8 }}>
                {[
                  { id: 'non_connect', label: 'Non-Connect', activeBg: '#0d9488' },
                  { id: 'cold', label: 'Cold Status', activeBg: '#0284c7' },
                ].map(pt => (
                  <button
                    key={pt.id}
                    type="button"
                    onClick={() => {
                      setNcPoolType(pt.id)
                      setNcView('pool')
                      setNcPage(1)
                      setNcSelectedIds([])
                    }}
                    style={{
                      padding: '5px 12px',
                      borderRadius: 6,
                      border: 'none',
                      background: ncPoolType === pt.id ? pt.activeBg : 'transparent',
                      color: ncPoolType === pt.id ? '#fff' : '#334155',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {pt.label}
                  </button>
                ))}
              </div>

              <div style={{ display: 'inline-flex', gap: 6, background: '#f1f5f9', padding: 4, borderRadius: 8 }}>
                {[
                  {
                    id: 'pool',
                    label: `${isColdPool ? 'Cold Pool' : 'Not-Connect Pool'} (${ncData.summary?.totalNonConnectAll ?? 0})`,
                  },
                  {
                    id: 'recycled',
                    label: `Recycled from ${poolLabel} (${ncData.summary?.totalRecycledAll ?? 0})`,
                  },
                ].map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setNcView(tab.id)
                      setNcPage(1)
                      setNcSelectedIds([])
                    }}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 6,
                      border: 'none',
                      background: ncView === tab.id ? (isColdPool ? '#0284c7' : '#0d9488') : 'transparent',
                      color: ncView === tab.id ? '#fff' : '#334155',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-pulse-secondary"
                onClick={openRecycleConfigModal}
                style={{ fontSize: 12, padding: '6px 12px', display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                <Settings size={14} /> Recycle Config
              </button>

              {ncView === 'pool' && (
                <>
                  {ncSelectedIds.length > 0 && (
                    <button
                      type="button"
                      className="btn-pulse"
                      disabled={ncRecycling}
                      onClick={() => handleManualRecycle({ leadIds: ncSelectedIds })}
                      style={{ fontSize: 12, padding: '6px 12px', background: '#0d9488', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                    >
                      <RotateCcw size={13} /> {ncRecycling ? 'Recycling...' : `Recycle Selected (${ncSelectedIds.length})`}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-pulse"
                    disabled={ncRecycling}
                    onClick={() => handleManualRecycle({ runAutoRule: true })}
                    style={{ fontSize: 12, padding: '6px 12px', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                  >
                    <RotateCcw size={13} />
                    {ncRecycling
                      ? 'Running...'
                      : `Manual Recycle Stale (${ncData.summary?.eligibleAutoCount ?? 0})`}
                  </button>
                </>
              )}

              <button
                type="button"
                className="btn-pulse-secondary"
                onClick={loadNonConnectLeads}
                style={{ fontSize: 12, padding: '6px 10px', display: 'inline-flex', alignItems: 'center', gap: 4 }}
              >
                <RefreshCw size={13} /> Refresh
              </button>
            </div>
          </div>

          {/* Filter Bar (Current Month Default + All Leads Filters) */}
          <div className="template-card" style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
                <Search size={14} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input
                  type="text"
                  value={ncSearch}
                  onChange={e => {
                    setNcSearch(e.target.value)
                    setNcPage(1)
                  }}
                  placeholder="Search by name, ID, phone, email, course, advisor..."
                  style={{ width: '100%', padding: '6px 28px 6px 28px', fontSize: 12.5, borderRadius: 7, border: '1px solid #cbd5e1' }}
                />
                {ncSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setNcSearch('')
                      setNcPage(1)
                    }}
                    style={{ position: 'absolute', right: 7, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              {/* Date Filter (Current Month Default) */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Calendar size={14} color="#64748b" />
                <select
                  value={ncDatePreset}
                  onChange={e => {
                    setNcDatePreset(e.target.value)
                    setNcPage(1)
                  }}
                  style={{ padding: '6px 10px', fontSize: 12, borderRadius: 7, border: '1px solid #cbd5e1', fontWeight: 600 }}
                >
                  <option value="this_month">Current Month (Default)</option>
                  <option value="today">Today</option>
                  <option value="last_7">Last 7 Days</option>
                  <option value="last_30">Last 30 Days</option>
                  <option value="all">All Time</option>
                  <option value="custom">Custom Range</option>
                </select>
              </div>

              {ncDatePreset === 'custom' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="date"
                    value={ncFrom}
                    onChange={e => {
                      setNcFrom(e.target.value)
                      setNcPage(1)
                    }}
                    style={{ padding: '5px 8px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1' }}
                  />
                  <span style={{ fontSize: 12, color: '#64748b' }}>to</span>
                  <input
                    type="date"
                    value={ncTo}
                    onChange={e => {
                      setNcTo(e.target.value)
                      setNcPage(1)
                    }}
                    style={{ padding: '5px 8px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1' }}
                  />
                </div>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <select
                value={ncRepId}
                onChange={e => {
                  setNcRepId(e.target.value)
                  setNcPage(1)
                }}
                style={{ padding: '5px 10px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1' }}
              >
                <option value="All">All Advisors</option>
                <option value="UNASSIGNED">Unassigned</option>
                {salesReps.map(r => (
                  <option key={r.id || r._id} value={r.id || r._id}>
                    {r.name}
                  </option>
                ))}
              </select>

              <select
                value={ncQualification}
                onChange={e => {
                  setNcQualification(e.target.value)
                  setNcPage(1)
                }}
                style={{ padding: '5px 10px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1' }}
              >
                <option value="All">All Qualifications</option>
                {(ncData.filterOptions?.qualifications || []).map(q => (
                  <option key={q} value={q}>{q}</option>
                ))}
              </select>

              <select
                value={ncSource}
                onChange={e => {
                  setNcSource(e.target.value)
                  setNcPage(1)
                }}
                style={{ padding: '5px 10px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1' }}
              >
                <option value="All">All Sources</option>
                {(ncData.filterOptions?.sources || []).map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>

              <select
                value={ncCampaign}
                onChange={e => {
                  setNcCampaign(e.target.value)
                  setNcPage(1)
                }}
                style={{ padding: '5px 10px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1', maxWidth: 220 }}
              >
                <option value="All">All Campaigns</option>
                {(ncData.filterOptions?.campaigns || []).map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>

              <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>Display:</span>
                <select
                  value={ncLimit}
                  onChange={e => {
                    setNcLimit(Number(e.target.value))
                    setNcPage(1)
                  }}
                  style={{ padding: '5px 10px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1', fontWeight: 600 }}
                >
                  <option value={20}>20 per page</option>
                  <option value={30}>30 per page</option>
                  <option value={50}>50 per page</option>
                  <option value={100}>100 per page</option>
                </select>
              </div>
            </div>
          </div>

          {/* Leads Table */}
          <div className="template-card" style={{ overflow: 'hidden' }}>
            {ncLoading ? (
              <div style={{ padding: 28, textAlign: 'center', fontSize: 13, color: '#64748b' }}>
                Loading {ncView === 'pool' ? 'Not-Connect Pool' : 'Recycled Leads'}...
              </div>
            ) : ncData.leads.length === 0 ? (
              <div style={{ padding: 32, textAlign: 'center', fontSize: 13, color: '#64748b' }}>
                {ncView === 'pool'
                  ? 'No NON-CONNECT leads found for the selected month / filters.'
                  : 'No leads recycled from Non-Connect found for the selected month / filters.'}
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="leads-table" style={{ width: '100%' }}>
                  <thead>
                    <tr>
                      {ncView === 'pool' && (
                        <th style={{ width: 34 }}>
                          <input
                            type="checkbox"
                            checked={
                              ncData.leads.length > 0 &&
                              ncData.leads.every(l => ncSelectedIds.includes(l.id))
                            }
                            onChange={e => {
                              if (e.target.checked) {
                                setNcSelectedIds(ncData.leads.map(l => l.id))
                              } else {
                                setNcSelectedIds([])
                              }
                            }}
                          />
                        </th>
                      )}
                      <th>Lead</th>
                      <th>Phone</th>
                      <th>Course / Qualification</th>
                      <th>Source / Campaign</th>
                      <th>{ncView === 'pool' ? 'Current Advisor' : 'Previous → Current Advisor'}</th>
                      <th>{ncView === 'pool' ? `Days in ${poolLabel}` : 'Recycled At / Status'}</th>
                      <th>Cycles</th>
                      {ncView === 'pool' && <th style={{ textAlign: 'right' }}>Action</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {ncData.leads.map(l => (
                      <tr key={l.id}>
                        {ncView === 'pool' && (
                          <td>
                            <input
                              type="checkbox"
                              checked={ncSelectedIds.includes(l.id)}
                              onChange={e => {
                                if (e.target.checked) {
                                  setNcSelectedIds(prev => [...prev, l.id])
                                } else {
                                  setNcSelectedIds(prev => prev.filter(id => id !== l.id))
                                }
                              }}
                            />
                          </td>
                        )}
                        <td>
                          <div style={{ fontWeight: 700, color: '#0f172a' }}>{l.fullName}</div>
                          <div style={{ fontSize: 11, color: '#64748b', fontFamily: 'monospace' }}>#{l.shortId}</div>
                        </td>
                        <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{l.phone || '—'}</td>
                        <td>
                          <div style={{ fontWeight: 600, fontSize: 12 }}>{l.courseProgram || '—'}</div>
                          <div style={{ fontSize: 11, color: '#64748b' }}>{l.qualification || '—'}</div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, fontSize: 12 }}>{l.leadSource || l.source || '—'}</div>
                          {l.campaignName && (
                            <div style={{ fontSize: 11, color: '#64748b', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {l.campaignName}
                            </div>
                          )}
                        </td>
                        <td>
                          {ncView === 'pool' ? (
                            <span style={{ fontWeight: 600, color: '#334155', fontSize: 12 }}>
                              {l.assignedTo?.repName || 'Unassigned'}
                            </span>
                          ) : (
                            <div style={{ fontSize: 12 }}>
                              <span style={{ color: '#64748b' }}>{l.lastNonConnectAdvisor?.repName || '—'}</span>
                              <span style={{ margin: '0 4px', color: '#0d9488', fontWeight: 800 }}>→</span>
                              <span style={{ fontWeight: 700, color: '#0f172a' }}>{l.assignedTo?.repName || 'Unassigned'}</span>
                            </div>
                          )}
                        </td>
                        <td>
                          {ncView === 'pool' ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <span
                                style={{
                                  padding: '2px 8px',
                                  borderRadius: 99,
                                  fontSize: 11,
                                  fontWeight: 700,
                                  background: l.isStaleEligible ? '#fef3c7' : '#f1f5f9',
                                  color: l.isStaleEligible ? '#b45309' : '#475569',
                                }}
                              >
                                {l.daysInNonConnect}d
                              </span>
                              {l.isStaleEligible && (
                                <span style={{ fontSize: 10.5, fontWeight: 700, color: '#0d9488' }}>Eligible</span>
                              )}
                            </div>
                          ) : (
                            <div style={{ fontSize: 11.5 }}>
                              <div style={{ fontWeight: 700, color: '#0f172a' }}>{l.leadStatus}</div>
                              <div style={{ color: '#64748b' }}>
                                {l.lastNonConnectRecycledAt
                                  ? new Date(l.lastNonConnectRecycledAt).toLocaleString('en-IN')
                                  : '—'}
                              </div>
                            </div>
                          )}
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                            <span
                              style={{
                                padding: '2px 7px',
                                borderRadius: 99,
                                fontSize: 11,
                                fontWeight: 700,
                                background: l.isLimitReached
                                  ? '#fee2e2'
                                  : l.nonConnectRecycleCount > 0
                                    ? '#ccfbf1'
                                    : '#f1f5f9',
                                color: l.isLimitReached
                                  ? '#b91c1c'
                                  : l.nonConnectRecycleCount > 0
                                    ? '#0f766e'
                                    : '#64748b',
                              }}
                            >
                              {l.nonConnectRecycleCount || 0}
                              {ncData.summary?.maxCycles > 0 ? ` / ${ncData.summary.maxCycles}x` : 'x'}
                            </span>
                            {l.isLimitReached && (
                              <span style={{ fontSize: 10.5, fontWeight: 700, color: '#b91c1c' }}>
                                Limit Reached
                              </span>
                            )}
                          </div>
                        </td>
                        {ncView === 'pool' && (
                          <td style={{ textAlign: 'right' }}>
                            <button
                              type="button"
                              disabled={ncRecycling}
                              onClick={() => handleManualRecycle({ leadIds: [l.id] })}
                              className="btn-pulse-secondary"
                              style={{ fontSize: 11.5, padding: '4px 9px', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                            >
                              <RotateCcw size={12} /> {l.isLimitReached ? 'Apply Limit' : 'Recycle'}
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination Footer */}
            {ncData.pagination?.total > 0 && (
              <div
                style={{
                  padding: '10px 16px',
                  borderTop: '1px solid #e2e8f0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                  fontSize: 12,
                  color: '#475569',
                }}
              >
                <span>
                  Showing page <strong>{ncData.pagination.page}</strong> of{' '}
                  <strong>{ncData.pagination.totalPages}</strong> ({ncData.pagination.total} leads)
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn-pulse-secondary"
                    disabled={ncPage <= 1}
                    onClick={() => setNcPage(p => Math.max(1, p - 1))}
                    style={{ fontSize: 12, padding: '4px 10px' }}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="btn-pulse-secondary"
                    disabled={ncPage >= (ncData.pagination.totalPages || 1)}
                    onClick={() => setNcPage(p => p + 1)}
                    style={{ fontSize: 12, padding: '4px 10px' }}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* RECYCLE CONFIG MODAL */}
      {ncConfigModal && (
        <div className="modal-overlay" style={{ zIndex: 120 }}>
          <div className="modal-card" style={{ maxWidth: 520, width: '95%' }}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Settings size={16} color="#0d9488" />
                <span style={{ fontWeight: 800 }}>
                  {ncConfigModal.poolType === 'cold' ? 'Cold Status' : 'Non-Connect'} Auto-Recycle Configuration
                </span>
              </div>
              <button type="button" className="modal-close-btn" onClick={() => setNcConfigModal(null)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveRecycleConfig}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: 16 }}>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    padding: 12,
                    borderRadius: 8,
                    background: ncConfigModal.enabled ? '#f0fdfa' : '#f8fafc',
                    border: `1px solid ${ncConfigModal.enabled ? '#5eead4' : '#e2e8f0'}`,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={ncConfigModal.enabled}
                    onChange={e => setNcConfigModal(prev => ({ ...prev, enabled: e.target.checked }))}
                    style={{ marginTop: 3 }}
                  />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13, color: '#0f172a' }}>
                      Enable Daily Auto-Recycle Cron (IST)
                    </div>
                    <div style={{ fontSize: 11.5, color: '#64748b' }}>
                      Automatically runs every day at the configured IST time to re-allocate stale{' '}
                      {ncConfigModal.poolType === 'cold' ? 'COLD' : 'NON-CONNECT'} leads to different active advisors as fresh NEW LEADs.
                    </div>
                  </div>
                </label>

                <label style={{ fontSize: 12.5, fontWeight: 700, color: '#0f172a' }}>
                  Daily Cron Run Time (IST — Default 09:00 AM)
                  <input
                    type="time"
                    required
                    value={ncConfigModal.cronTimeIst || '09:00'}
                    onChange={e => setNcConfigModal(prev => ({ ...prev, cronTimeIst: e.target.value }))}
                    style={{ width: '100%', padding: '7px 10px', marginTop: 4, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                  />
                </label>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <label style={{ fontSize: 12.5, fontWeight: 700, color: '#0f172a' }}>
                    Recycle After (Days in {ncConfigModal.poolType === 'cold' ? 'Cold' : 'Non-Connect'})
                    <input
                      type="number"
                      min={1}
                      max={180}
                      required
                      value={ncConfigModal.staleDays}
                      onChange={e => setNcConfigModal(prev => ({ ...prev, staleDays: e.target.value }))}
                      style={{ width: '100%', padding: '7px 10px', marginTop: 4, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                    />
                    <span style={{ display: 'block', fontSize: 11, color: '#64748b', marginTop: 3, fontWeight: 400 }}>
                      e.g., 7 = stale after 7+ days.
                    </span>
                  </label>

                  <label style={{ fontSize: 12.5, fontWeight: 700, color: '#0f172a' }}>
                    Cycle Limit (Max Recycles)
                    <input
                      type="number"
                      min={0}
                      max={50}
                      required
                      value={ncConfigModal.maxCycles}
                      onChange={e => setNcConfigModal(prev => ({ ...prev, maxCycles: e.target.value }))}
                      style={{ width: '100%', padding: '7px 10px', marginTop: 4, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                    />
                    <span style={{ display: 'block', fontSize: 11, color: '#64748b', marginTop: 3, fontWeight: 400 }}>
                      After limit, lead is not cycled (0 = unlimited).
                    </span>
                  </label>
                </div>

                {Number(ncConfigModal.maxCycles) > 0 && (
                  <label style={{ fontSize: 12.5, fontWeight: 700, color: '#0f172a' }}>
                    After Cycle Limit Reached
                    <select
                      value={ncConfigModal.afterLimitAction}
                      onChange={e => setNcConfigModal(prev => ({ ...prev, afterLimitAction: e.target.value }))}
                      style={{ width: '100%', padding: '7px 10px', marginTop: 4, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12.5, fontWeight: 600 }}
                    >
                      <option value={ncConfigModal.poolType === 'cold' ? 'stay_cold' : 'stay_non_connect'}>
                        Stay in {ncConfigModal.poolType === 'cold' ? 'Cold' : 'Non-Connect'} (Default)
                      </option>
                      <option value="move_to_lost">Move to LOST</option>
                      <option value="remove_lead">To Be Removed (Delete Lead)</option>
                    </select>
                    {ncConfigModal.afterLimitAction === 'remove_lead' && (
                      <span style={{ display: 'block', fontSize: 11, color: '#dc2626', marginTop: 3, fontWeight: 600 }}>
                        Warning: Leads exceeding {ncConfigModal.maxCycles} cycle(s) will be permanently deleted when processed.
                      </span>
                    )}
                  </label>
                )}

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={ncConfigModal.excludePreviousAdvisor}
                    onChange={e => setNcConfigModal(prev => ({ ...prev, excludePreviousAdvisor: e.target.checked }))}
                  />
                  <span>Exclude current advisor (always assign to a different active advisor when available)</span>
                </label>

                <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, color: '#0f172a', marginBottom: 8 }}>
                    <Users size={14} color="#0d9488" />
                    <span>Recycle Assignment Advisors</span>
                  </div>

                  <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                    <button
                      type="button"
                      onClick={() => setNcConfigModal(prev => ({ ...prev, useAllAdvisors: true }))}
                      style={{
                        flex: 1,
                        padding: '7px 10px',
                        borderRadius: 6,
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                        border: ncConfigModal.useAllAdvisors ? '1.5px solid #0d9488' : '1px solid #cbd5e1',
                        background: ncConfigModal.useAllAdvisors ? '#f0fdfa' : '#fff',
                        color: ncConfigModal.useAllAdvisors ? '#0f766e' : '#475569',
                      }}
                    >
                      All Active Advisors (Default)
                    </button>
                    <button
                      type="button"
                      onClick={() => setNcConfigModal(prev => ({ ...prev, useAllAdvisors: false }))}
                      style={{
                        flex: 1,
                        padding: '7px 10px',
                        borderRadius: 6,
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                        border: !ncConfigModal.useAllAdvisors ? '1.5px solid #0d9488' : '1px solid #cbd5e1',
                        background: !ncConfigModal.useAllAdvisors ? '#f0fdfa' : '#fff',
                        color: !ncConfigModal.useAllAdvisors ? '#0f766e' : '#475569',
                      }}
                    >
                      Select Specific Advisors
                    </button>
                  </div>

                  {!ncConfigModal.useAllAdvisors && (
                    <div style={{ maxHeight: 180, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, paddingRight: 4 }}>
                      {(ncConfigModal.activeAdvisors || []).map(rep => {
                        const checked = ncConfigModal.advisorIds.includes(rep.id)
                        return (
                          <label
                            key={rep.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '6px 8px',
                              borderRadius: 6,
                              background: checked ? '#f0fdfa' : '#f8fafc',
                              border: '1px solid #e2e8f0',
                              fontSize: 12,
                              cursor: 'pointer',
                            }}
                          >
                            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={e => {
                                  setNcConfigModal(prev => ({
                                    ...prev,
                                    advisorIds: e.target.checked
                                      ? [...prev.advisorIds, rep.id]
                                      : prev.advisorIds.filter(id => id !== rep.id),
                                  }))
                                }}
                              />
                              <span style={{ fontWeight: 600, color: '#0f172a' }}>{rep.name}</span>
                            </span>
                            <span style={{ fontSize: 11, color: rep.paused ? '#d97706' : '#059669', fontWeight: 600 }}>
                              {rep.paused ? 'Paused' : 'Active'}
                            </span>
                          </label>
                        )
                      })}
                    </div>
                  )}
                </div>

                {ncConfigModal.lastRunAt && (
                  <div style={{ fontSize: 11.5, color: '#475569', background: '#f8fafc', padding: '8px 10px', borderRadius: 6, border: '1px solid #e2e8f0' }}>
                    <strong>Last Run ({ncConfigModal.lastRunMode || 'manual'}):</strong>{' '}
                    {new Date(ncConfigModal.lastRunAt).toLocaleString('en-IN')} — {ncConfigModal.lastRunMessage}
                  </div>
                )}
              </div>
              <div className="modal-footer" style={{ padding: '10px 16px', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn-pulse-secondary" onClick={() => setNcConfigModal(null)}>Cancel</button>
                <button type="submit" className="btn-pulse" disabled={savingNcConfig} style={{ background: '#0d9488' }}>
                  {savingNcConfig ? 'Saving...' : 'Save Configuration'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

