import React, { useState, useEffect, useCallback } from 'react'
import {
  LayoutDashboard,
  Users,
  PieChart,
  LogOut,
  Menu,
  X,
  Globe,
  RefreshCw,
  Calendar,
  ArrowRight,
  Search,
  ChevronLeft,
  ChevronRight,
  Eye,
  Tag,
} from 'lucide-react'
import { api } from '../api'
import DemographicsReportView from '../components/DemographicsReportView'
import AppUpdateMenuControl from '../components/AppUpdateMenuControl'
import MetaConfigModal from '../components/MetaConfigModal'
import InfoHint from '../components/InfoHint'

const STATUS_PILLS = [
  'All',
  'Contacted',
  'NEW LEAD',
  'HOT',
  'WARM',
  'COLD',
  'NON-CONNECT',
  'NON PROSPECT',
  'LOST',
  'QUALIFIED BUSINESS',
  'CONVERTED BUSINESS',
  'ONBOARDED BUSINESS',
]

const STATUS_BADGE_COLORS = {
  'NEW LEAD': { bg: '#f3e8ff', color: '#7c3aed' },
  HOT: { bg: '#fee2e2', color: '#dc2626' },
  WARM: { bg: '#ffedd5', color: '#ea580c' },
  COLD: { bg: '#dbeafe', color: '#2563eb' },
  'NON-CONNECT': { bg: '#fef3c7', color: '#d97706' },
  'NON PROSPECT': { bg: '#f1f5f9', color: '#475569' },
  LOST: { bg: '#fee2e2', color: '#991b1b' },
  'QUALIFIED BUSINESS': { bg: '#dcfce7', color: '#15803d' },
  'CONVERTED BUSINESS': { bg: '#d1fae5', color: '#047857' },
  'ONBOARDED BUSINESS': { bg: '#ccfbf1', color: '#0f766e' },
}

export default function MarketingDashboard({ user, onLogout }) {
  const [activeTab, setActiveTab] = useState('overview') // 'overview' | 'all-leads' | 'demographics'
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [toast, setToast] = useState(null)

  // Period filter for Overview & All Leads
  const [period, setPeriod] = useState('this_month') // 'today' | 'this_month' | 'all' | 'custom'
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')

  // Overview Stats & Sales Reps
  const [stats, setStats] = useState(null)
  const [statsLoading, setStatsLoading] = useState(true)
  const [salesReps, setSalesReps] = useState([])

  // All Leads (Backend-Paginated)
  const [leads, setLeads] = useState([])
  const [leadsLoading, setLeadsLoading] = useState(false)
  const [statusFilter, setStatusFilter] = useState('All')
  const [qualFilter, setQualFilter] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(30)
  const [totalLeadsCount, setTotalLeadsCount] = useState(0)
  const [totalPages, setTotalPages] = useState(1)

  // Meta Config Modal & Lead Detail Modal
  const [showMetaModal, setShowMetaModal] = useState(false)
  const [selectedLead, setSelectedLead] = useState(null)

  const showNotify = useCallback((message, type = 'success') => {
    setToast({ message, type })
    setTimeout(() => {
      setToast(prev => (prev && prev.message === message ? null : prev))
    }, 3500)
  }, [])

  // Debounce search query
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [searchQuery])

  const loadOverview = useCallback(async () => {
    setStatsLoading(true)
    try {
      const params = {
        period,
        ...(period === 'custom' && customFrom ? { fromDate: customFrom } : {}),
        ...(period === 'custom' && customTo ? { toDate: customTo } : {}),
      }
      const [statsRes, repsRes] = await Promise.all([
        api.getStats(params),
        api.getSalesReps().catch(() => ({ reps: [] })),
      ])
      setStats(statsRes)
      setSalesReps(repsRes?.reps || (Array.isArray(repsRes) ? repsRes : []))
    } catch (err) {
      showNotify(err.message || 'Failed to load dashboard overview', 'error')
    } finally {
      setStatsLoading(false)
    }
  }, [period, customFrom, customTo, showNotify])

  useEffect(() => {
    loadOverview()
  }, [loadOverview])

  const loadLeadsList = useCallback(async () => {
    if (activeTab !== 'all-leads') return
    setLeadsLoading(true)
    try {
      const queryParams = {
        page,
        limit: pageSize,
        period,
        ...(period === 'custom' && customFrom ? { fromDate: customFrom } : {}),
        ...(period === 'custom' && customTo ? { toDate: customTo } : {}),
        ...(qualFilter !== 'All' ? { qualification: qualFilter } : {}),
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
      }

      if (statusFilter === 'Contacted') {
        queryParams.status = 'Contacted'
      } else if (statusFilter !== 'All') {
        queryParams.leadStatus = statusFilter
      }

      const res = await api.getLeads(queryParams)
      const list = Array.isArray(res) ? res : res?.leads || []
      const pg = res?.pagination || {}
      setLeads(list)
      setTotalLeadsCount(pg.total ?? list.length)
      setTotalPages(pg.totalPages ?? 1)
    } catch (err) {
      showNotify(err.message || 'Failed to fetch leads', 'error')
    } finally {
      setLeadsLoading(false)
    }
  }, [
    activeTab,
    page,
    pageSize,
    period,
    customFrom,
    customTo,
    statusFilter,
    qualFilter,
    debouncedSearch,
    showNotify,
  ])

  useEffect(() => {
    loadLeadsList()
  }, [loadLeadsList])

  const openLeadFilterView = statusValue => {
    setStatusFilter(statusValue)
    setPage(1)
    setActiveTab('all-leads')
  }

  const openLeadDetail = async lead => {
    setSelectedLead(lead)
    try {
      const res = await api.getLeadById(lead.id || lead._id)
      if (res?.lead) setSelectedLead(res.lead)
    } catch {
      // Keep summary lead
    }
  }

  const userInitials =
    user?.avatar ||
    (user?.name || 'MK')
      .split(' ')
      .filter(Boolean)
      .map(part => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase()

  const newLeadCount = stats?.newLeadCount ?? 0
  const assignedCount = stats?.assignedCount ?? 0
  const poolCount = stats?.poolCount ?? 0
  const contactedCount = stats?.contactedCount ?? 0
  const nonConnectCount = stats?.nonConnectCount ?? 0
  const nonProspectCount = stats?.nonProspectCount ?? 0
  const hotCount = stats?.hotCount ?? 0
  const warmCount = stats?.warmCount ?? 0
  const coldCount = stats?.coldCount ?? 0
  const lostCount = stats?.lostCount ?? 0

  const periodLabel =
    period === 'today'
      ? 'Today'
      : period === 'this_month'
        ? new Date().toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
        : period === 'custom' && customFrom && customTo
          ? `${customFrom} to ${customTo}`
          : 'Till Now'

  return (
    <div className="app-container">
      {/* Toast Notification */}
      {toast && (
        <div
          style={{
            position: 'fixed',
            top: 20,
            right: 20,
            zIndex: 10050,
            background: toast.type === 'error' ? '#dc2626' : '#0f766e',
            color: '#fff',
            padding: '10px 16px',
            borderRadius: 10,
            fontSize: 13,
            fontWeight: 600,
            boxShadow: '0 10px 24px rgba(15, 23, 42, 0.2)',
            maxWidth: 360,
          }}
        >
          {toast.message}
        </div>
      )}

      {mobileMenuOpen && (
        <div className="sidebar-backdrop" onClick={() => setMobileMenuOpen(false)} />
      )}

      {/* Left Sidebar */}
      <aside className={`sidebar ${mobileMenuOpen ? 'sidebar-mobile-open' : ''}`}>
        <div className="sidebar-brand">
          <div className="sidebar-drawer-top">
            <button
              className="sidebar-close-btn"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close Navigation"
              title="Close Menu"
            >
              <X size={18} />
            </button>
          </div>
          <div className="brand-logo-container">
            <img
              src="/logo-brand-white.png"
              alt="Futureace Academy Logo"
              className="brand-logo-img"
            />
          </div>
          <div className="sidebar-brand-text">
            <h2>CRM</h2>
            <span>Marketing Portal</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          <div
            className={`nav-item ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('overview')
              setMobileMenuOpen(false)
            }}
          >
            <span className="nav-item-icon">
              <LayoutDashboard size={16} />
            </span>
            <span>Dashboard Overview</span>
          </div>

          <div
            className={`nav-item ${activeTab === 'all-leads' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('all-leads')
              setMobileMenuOpen(false)
            }}
          >
            <span className="nav-item-icon">
              <Users size={16} />
            </span>
            <span>All Leads</span>
          </div>

          <div
            className={`nav-item ${activeTab === 'demographics' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('demographics')
              setMobileMenuOpen(false)
            }}
          >
            <span className="nav-item-icon">
              <PieChart size={16} />
            </span>
            <span>Demographics Report</span>
          </div>
        </nav>

        {/* Signed-in Marketing User Card */}
        <div
          style={{
            padding: '14px 16px',
            borderTop: '1px solid rgba(255,255,255,0.1)',
            marginTop: 'auto',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: '50%',
                background: 'rgba(14, 165, 233, 0.2)',
                border: '1px solid rgba(56, 189, 248, 0.35)',
                color: '#7dd3fc',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: 12,
                flexShrink: 0,
              }}
            >
              {userInitials}
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: '#f8fafc',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {user?.name || 'Marketing User'}
              </div>
              <div style={{ fontSize: 11, color: '#7dd3fc', fontWeight: 600 }}>
                {user?.title || 'Marketing Executive'}
              </div>
            </div>
          </div>
        </div>

        <div className="sidebar-footer" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <AppUpdateMenuControl showNotify={showNotify} />
          <button className="btn-sidebar-logout" onClick={onLogout}>
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="main-content">
        <div className="content-area">
          {/* Header Row */}
          <div className="page-header-row" style={{ flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <button
                className="btn-hamburger"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open Navigation Menu"
                title="Open Navigation Menu"
              >
                <Menu size={18} />
              </button>
              <div>
                <h1 className="page-title">
                  {activeTab === 'overview'
                    ? 'Dashboard Overview'
                    : activeTab === 'all-leads'
                      ? 'All Leads'
                      : 'Lead Demographics Report'}
                </h1>
                <p className="page-subtitle">
                  Futureace Academy CRM • Admissions &amp; Lead Allocation System
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-pulse"
                onClick={() => setShowMetaModal(true)}
                style={{ fontSize: 12.5, padding: '7px 14px', display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <Globe size={14} />
                <span>Meta Graph API</span>
              </button>
              <button
                type="button"
                className="btn-pulse-secondary"
                onClick={() => {
                  loadOverview()
                  if (activeTab === 'all-leads') loadLeadsList()
                }}
                title="Refresh Data"
                style={{ padding: '7px 10px' }}
              >
                <RefreshCw size={15} className={statsLoading || leadsLoading ? 'spin' : ''} />
              </button>
            </div>
          </div>

          {/* Period Filter Bar (Overview & All Leads) */}
          {activeTab !== 'demographics' && (
            <div
              className="template-card"
              style={{
                padding: '10px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, color: '#475569' }}>
                  <Calendar size={14} color="#0284c7" /> Period:
                </span>
                {[
                  { id: 'today', label: 'Today' },
                  { id: 'this_month', label: 'Current Month' },
                  { id: 'all', label: 'Till Now' },
                  { id: 'custom', label: 'Custom Range' },
                ].map(p => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setPeriod(p.id)
                      setPage(1)
                    }}
                    style={{
                      padding: '5px 12px',
                      borderRadius: 7,
                      border: period === p.id ? '1px solid #0284c7' : '1px solid #cbd5e1',
                      background: period === p.id ? '#0284c7' : '#fff',
                      color: period === p.id ? '#fff' : '#334155',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {p.label}
                  </button>
                ))}

                {period === 'custom' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <input
                      type="date"
                      value={customFrom}
                      onChange={e => {
                        setCustomFrom(e.target.value)
                        setPage(1)
                      }}
                      style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12 }}
                    />
                    <span style={{ fontSize: 12, color: '#64748b' }}>to</span>
                    <input
                      type="date"
                      value={customTo}
                      onChange={e => {
                        setCustomTo(e.target.value)
                        setPage(1)
                      }}
                      style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12 }}
                    />
                  </div>
                )}
              </div>

              <div style={{ fontSize: 12, color: '#64748b' }}>
                Showing: <strong style={{ color: '#0f172a' }}>{periodLabel}</strong>
              </div>
            </div>
          )}

          {/* TAB 1: DASHBOARD OVERVIEW */}
          {activeTab === 'overview' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <h2 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
                    My Lead Dashboard
                  </h2>
                  <span style={{ fontSize: 11.5, background: '#f1f5f9', color: '#475569', padding: '3px 10px', borderRadius: 99, fontWeight: 600 }}>
                    Click any card to view backend-paginated lead list
                  </span>
                </div>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: '#1b2b6b' }}>
                  Total Leads: {stats?.totalLeads ?? 0}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
                {[
                  {
                    title: 'New Leads',
                    value: newLeadCount,
                    color: '#7c3aed',
                    sub: poolCount > 0 ? `Waiting for first call • ${poolCount} in Pool` : 'Assigned, waiting for first call',
                    info: 'Assigned leads still in NEW LEAD status awaiting first counselor outreach.',
                    onClick: () => openLeadFilterView('NEW LEAD'),
                  },
                  {
                    title: 'Leads Assigned',
                    value: assignedCount,
                    color: '#0284c7',
                    sub: `Distributed across ${salesReps.length} counselors`,
                    info: 'Total leads assigned to admissions counselors.',
                    onClick: () => openLeadFilterView('All'),
                  },
                  {
                    title: 'Connected Leads',
                    value: contactedCount,
                    color: '#10b981',
                    sub: `${stats?.contactRate || 0}% overall contact rate`,
                    info: 'Assigned leads successfully connected / contacted by counselors.',
                    onClick: () => openLeadFilterView('Contacted'),
                  },
                  {
                    title: 'Non-Connected',
                    value: nonConnectCount,
                    color: '#f59e0b',
                    sub: 'Ringing, busy, or unreachable',
                    info: 'Assigned leads currently in NON-CONNECT status.',
                    onClick: () => openLeadFilterView('NON-CONNECT'),
                  },
                  {
                    title: 'Non Prospect',
                    value: nonProspectCount,
                    color: '#64748b',
                    sub: 'Not eligible or wrong domain',
                    info: 'Leads marked NON PROSPECT (end of cycle).',
                    onClick: () => openLeadFilterView('NON PROSPECT'),
                  },
                  {
                    title: 'Hot',
                    value: hotCount,
                    color: '#dc2626',
                    sub: 'High-intent admission prospects',
                    info: 'Assigned leads currently classified in HOT status.',
                    onClick: () => openLeadFilterView('HOT'),
                  },
                  {
                    title: 'Warm',
                    value: warmCount,
                    color: '#ea580c',
                    sub: 'Moderate interest / follow-up',
                    info: 'Assigned leads currently classified in WARM status.',
                    onClick: () => openLeadFilterView('WARM'),
                  },
                  {
                    title: 'Cold',
                    value: coldCount,
                    color: '#2563eb',
                    sub: 'Low urgency / future intake',
                    info: 'Assigned leads currently classified in COLD status.',
                    onClick: () => openLeadFilterView('COLD'),
                  },
                  {
                    title: 'Lost',
                    value: lostCount,
                    color: '#991b1b',
                    sub: 'Declined / lost pool',
                    info: 'Assigned leads currently marked LOST (recyclable or cycle-ended).',
                    onClick: () => openLeadFilterView('LOST'),
                  },
                ].map(card => (
                  <div
                    key={card.title}
                    className="stage-stat-card"
                    style={{
                      borderLeft: `4px solid ${card.color}`,
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                    }}
                    onClick={card.onClick}
                  >
                    <div>
                      <div className="stage-stat-title" style={{ display: 'flex', alignItems: 'center' }}>
                        <span>{card.title}</span>
                        <InfoHint text={card.info} />
                      </div>
                      <div className="stage-stat-value" style={{ color: card.color }}>
                        {statsLoading ? '—' : card.value}
                      </div>
                    </div>
                    <div
                      className="stage-stat-sub"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 6,
                        marginTop: 6,
                      }}
                    >
                      <span>{card.sub}</span>
                      <ArrowRight size={12} style={{ color: '#94a3b8', flexShrink: 0 }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: ALL LEADS (BACKEND-PAGINATED) */}
          {activeTab === 'all-leads' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="template-card" style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 240, border: '1px solid #cbd5e1', borderRadius: 8, padding: '6px 10px', background: '#fff' }}>
                    <Search size={15} color="#94a3b8" />
                    <input
                      type="text"
                      placeholder="Search leads by name, ID, phone number, email, qualification or city..."
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      style={{ border: 'none', outline: 'none', width: '100%', fontSize: 13 }}
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>

                  <select
                    value={qualFilter}
                    onChange={e => {
                      setQualFilter(e.target.value)
                      setPage(1)
                    }}
                    style={{ padding: '6px 10px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1' }}
                  >
                    <option value="All">All Qualifications</option>
                    <option value="Post Graduation">Post Graduation</option>
                    <option value="Graduation / Degree">Graduation / Degree</option>
                  </select>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>Display:</span>
                    <select
                      value={pageSize}
                      onChange={e => {
                        setPageSize(Number(e.target.value))
                        setPage(1)
                      }}
                      style={{ padding: '6px 10px', fontSize: 12, borderRadius: 6, border: '1px solid #cbd5e1', fontWeight: 600 }}
                    >
                      <option value={20}>20 per page</option>
                      <option value={30}>30 per page</option>
                      <option value={50}>50 per page</option>
                      <option value={100}>100 per page</option>
                    </select>
                  </div>
                </div>

                {/* Status Pills */}
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                  {STATUS_PILLS.map(st => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setStatusFilter(st)
                        setPage(1)
                      }}
                      style={{
                        padding: '4px 10px',
                        borderRadius: 20,
                        fontSize: 11.5,
                        fontWeight: 600,
                        border: 'none',
                        cursor: 'pointer',
                        background: statusFilter === st ? '#1b2b6b' : '#f1f5f9',
                        color: statusFilter === st ? '#ffffff' : '#475569',
                      }}
                    >
                      {st === 'Contacted' ? 'Connected' : st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Leads Table */}
              <div className="template-card" style={{ overflow: 'hidden' }}>
                {leadsLoading ? (
                  <div style={{ padding: 32, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
                    Loading leads...
                  </div>
                ) : leads.length === 0 ? (
                  <div style={{ padding: 36, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
                    No leads found matching the selected filters.
                  </div>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table className="leads-table" style={{ width: '100%' }}>
                      <thead>
                        <tr>
                          <th>Candidate</th>
                          <th>Phone</th>
                          <th>Course / Qualification</th>
                          <th>Source / Campaign</th>
                          <th>Assigned Advisor</th>
                          <th>Status</th>
                          <th>Arrived (Date &amp; Time)</th>
                          <th style={{ textAlign: 'right' }}>Details</th>
                        </tr>
                      </thead>
                      <tbody>
                        {leads.map(lead => {
                          const badge = STATUS_BADGE_COLORS[lead.leadStatus] || { bg: '#f1f5f9', color: '#334155' }
                          return (
                            <tr key={lead.id || lead._id}>
                              <td>
                                <div style={{ fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                  <span>{lead.fullName}</span>
                                  {lead.formTag && (
                                    <span
                                      style={{
                                        fontSize: 10,
                                        fontWeight: 700,
                                        padding: '2px 7px',
                                        borderRadius: 99,
                                        background: '#f3e8ff',
                                        color: '#6b21a8',
                                        border: '1px solid #d8b4fe',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 3,
                                      }}
                                    >
                                      <Tag size={10} /> {lead.formTag}
                                    </span>
                                  )}
                                </div>
                                <div style={{ fontSize: 11, color: '#64748b', fontFamily: 'monospace' }}>
                                  #{(lead.id || lead._id || '').slice(-6).toUpperCase()}
                                </div>
                              </td>
                              <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{lead.phone || '—'}</td>
                              <td style={{ fontSize: 12 }}>
                                <div style={{ fontWeight: 600 }}>{lead.businessProgramName || lead.courseProgram || '—'}</div>
                                <div style={{ fontSize: 11, color: '#64748b' }}>{lead.qualification || '—'}</div>
                              </td>
                              <td style={{ fontSize: 12 }}>
                                <div style={{ fontWeight: 600 }}>{lead.leadSource || lead.platform || '—'}</div>
                                {lead.campaignName && (
                                  <div style={{ fontSize: 11, color: '#64748b', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {lead.campaignName}
                                  </div>
                                )}
                              </td>
                              <td style={{ fontSize: 12, fontWeight: 600, color: '#334155' }}>
                                {lead.assignedTo?.repName || 'Unassigned'}
                              </td>
                              <td>
                                <span
                                  style={{
                                    padding: '3px 9px',
                                    borderRadius: 99,
                                    fontSize: 11,
                                    fontWeight: 700,
                                    background: badge.bg,
                                    color: badge.color,
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {lead.leadStatus || 'NEW LEAD'}
                                </span>
                              </td>
                              <td style={{ fontSize: 11.5, color: '#475569', whiteSpace: 'nowrap' }}>
                                {(() => {
                                  const ts = lead.createdTime || lead.createdAt
                                  if (!ts) return '—'
                                  const d = new Date(ts)
                                  return (
                                    <div>
                                      <div style={{ fontWeight: 600, color: '#0f172a' }}>
                                        {d.toLocaleDateString('en-IN')}
                                      </div>
                                      <div style={{ fontSize: 10.5, color: '#64748b' }}>
                                        {d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                                      </div>
                                    </div>
                                  )
                                })()}
                              </td>
                              <td style={{ textAlign: 'right' }}>
                                <button
                                  type="button"
                                  className="btn-pulse-secondary"
                                  onClick={() => openLeadDetail(lead)}
                                  style={{ fontSize: 11.5, padding: '4px 8px', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                                >
                                  <Eye size={12} /> View
                                </button>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Pagination Controls */}
                {totalLeadsCount > 0 && (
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
                      Page <strong>{page}</strong> of <strong>{totalPages}</strong> • Total{' '}
                      <strong>{totalLeadsCount}</strong> leads
                    </span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn-pulse-secondary"
                        disabled={page <= 1}
                        onClick={() => setPage(p => Math.max(1, p - 1))}
                        style={{ fontSize: 12, padding: '4px 10px', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      >
                        <ChevronLeft size={14} /> Prev
                      </button>
                      <button
                        type="button"
                        className="btn-pulse-secondary"
                        disabled={page >= totalPages}
                        onClick={() => setPage(p => p + 1)}
                        style={{ fontSize: 12, padding: '4px 10px', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      >
                        Next <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: DEMOGRAPHICS REPORT */}
          {activeTab === 'demographics' && <DemographicsReportView showToast={showNotify} />}
        </div>
      </main>

      {/* META CONFIG & SYNC MODAL (View-Only for Marketing) */}
      <MetaConfigModal
        open={showMetaModal}
        onClose={() => setShowMetaModal(false)}
        salesReps={salesReps}
        showNotify={showNotify}
        readOnly={true}
        onSyncComplete={() => {
          loadOverview()
          if (activeTab === 'all-leads') loadLeadsList()
        }}
      />

      {/* LEAD DETAIL MODAL (Read-Only for Marketing) */}
      {selectedLead && (
        <div className="modal-overlay" style={{ zIndex: 10020 }}>
          <div className="modal-card" style={{ maxWidth: 620, width: '95%', maxHeight: '88vh' }}>
            <div className="modal-header">
              <div>
                <h3 style={{ margin: 0, fontSize: 16 }}>{selectedLead.fullName}</h3>
                <div style={{ fontSize: 11.5, color: '#cbd5e1' }}>
                  {selectedLead.phone} {selectedLead.email ? `• ${selectedLead.email}` : ''}
                </div>
              </div>
              <button type="button" className="modal-close-btn" onClick={() => setSelectedLead(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body" style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontSize: 12.5 }}>
                <div>
                  <span style={{ color: '#64748b' }}>Status:</span>{' '}
                  <strong>{selectedLead.leadStatus || 'NEW LEAD'}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b' }}>Assigned Advisor:</span>{' '}
                  <strong>{selectedLead.assignedTo?.repName || 'Unassigned'}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b' }}>Course:</span>{' '}
                  <strong>{selectedLead.businessProgramName || selectedLead.courseProgram || '—'}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b' }}>Qualification:</span>{' '}
                  <strong>{selectedLead.qualification || '—'}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b' }}>Source / Platform:</span>{' '}
                  <strong>{selectedLead.leadSource || selectedLead.platform || '—'}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b' }}>Campaign:</span>{' '}
                  <strong>{selectedLead.campaignName || '—'}</strong>
                </div>
                {selectedLead.formTag && (
                  <div>
                    <span style={{ color: '#64748b' }}>Form Tag:</span>{' '}
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: '2px 7px',
                        borderRadius: 99,
                        background: '#f3e8ff',
                        color: '#6b21a8',
                        border: '1px solid #d8b4fe',
                      }}
                    >
                      {selectedLead.formTag}
                    </span>
                  </div>
                )}
                <div>
                  <span style={{ color: '#64748b' }}>Arrived:</span>{' '}
                  <strong>
                    {selectedLead.createdTime || selectedLead.createdAt
                      ? new Date(selectedLead.createdTime || selectedLead.createdAt).toLocaleString('en-IN', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })
                      : '—'}
                  </strong>
                </div>
              </div>

              {Array.isArray(selectedLead.notes) && selectedLead.notes.length > 0 && (
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#0f172a', marginBottom: 6 }}>
                    Activity Notes
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 220, overflowY: 'auto' }}>
                    {selectedLead.notes.map((n, idx) => (
                      <div key={idx} style={{ padding: '8px 10px', borderRadius: 6, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 12 }}>
                        <div style={{ color: '#0f172a' }}>{n.text}</div>
                        <div style={{ fontSize: 10.5, color: '#64748b', marginTop: 2 }}>
                          {n.author} • {n.timestamp ? new Date(n.timestamp).toLocaleString('en-IN') : ''}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="modal-footer" style={{ padding: '10px 16px', justifyContent: 'flex-end' }}>
              <button type="button" className="btn-pulse-secondary" onClick={() => setSelectedLead(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
