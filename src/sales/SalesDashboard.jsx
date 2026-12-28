import React, { useState, useEffect, useRef } from 'react'
import {
  LayoutDashboard,
  Mail,
  FileText,
  Search,
  LogOut,
  PhoneCall,
  CalendarCheck,
  CheckCircle,
  Plus,
  RefreshCw,
  Send,
  User,
  MessageCircle,
  Clock,
  CheckCircle2,
  X,
  GraduationCap,
  Globe,
  AlertCircle,
  Menu,
  Layers,
  Users,
  MapPin,
  Phone,
  XCircle,
  BarChart3,
  IndianRupee,
  TrendingUp,
  ArrowRight,
  Calendar,
  Share2,
  ArrowLeft,
  UserPlus,
  Tag,
  Flame,
  Building2,
  Activity,
  RotateCcw,
  PieChart,
  Link2,
} from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { formatArrivalTime, playChime } from '../utils/alertUtils'
import StudentProfileModal from '../components/StudentProfileModal'
import LeadStepModal from '../components/LeadStepModal'
import ManualLeadModal from '../components/ManualLeadModal'
import FrdReportsView from '../components/FrdReportsView'
import FollowupScheduleView from '../components/FollowupScheduleView'
import ReferralDashboard from '../components/ReferralDashboard'
import AdminAdvancedReports from '../components/AdminAdvancedReports'
import DiscountReportView from '../components/DiscountReportView'
import ResponseSlaReportView from '../components/ResponseSlaReportView'
import PublicLinksView from '../components/PublicLinksView'
import LeadManagementView from '../components/LeadManagementView'
import ManagerTeamManagementView from '../components/ManagerTeamManagementView'
import AppUpdateMenuControl from '../components/AppUpdateMenuControl'
import TeamShiftsPanel from '../components/TeamShiftsPanel'
import OvertimeReportView from '../components/OvertimeReportView'
import DemographicsReportView from '../components/DemographicsReportView'
import AdmissionRevenueReportView from '../components/AdmissionRevenueReportView'
import IncentiveReportView from '../components/IncentiveReportView'
import InfoHint from '../components/InfoHint'
import { getSalesDisplayStatus, formatINR } from '../constants/leadLifecycle'

export default function SalesDashboard({ user, onLogout, onUserUpdated }) {
  const location = useLocation()
  const navigate = useNavigate()

  // Track active route: dashboard overview, personal queue, follow-up schedule, manager team view, public links, or sales reports
  const isDashboardView = location.pathname.startsWith('/dashboard') || location.pathname === '/'
  const isTeamView = location.pathname === '/team' || location.pathname.startsWith('/team/')
  const isScheduleView = location.pathname.startsWith('/schedule')
  const isPublicLinksView = location.pathname.startsWith('/public-links')
  const isLeadManagementView = location.pathname.startsWith('/lead-management')
  const isTeamManagementView = location.pathname.startsWith('/team-management')
  const isReportsView = location.pathname.startsWith('/reports')
  const isManagerUser = Boolean(user?.isGroupManager || user?.role === 'manager')
  const knownLeadIdsRef = useRef(null)
  const salesReportSlug = location.pathname.startsWith('/reports/')
    ? location.pathname.replace('/reports/', '').split('/')[0]
    : ''
  const [roleOverview, setRoleOverview] = useState(null)
  const [roleOverviewLoading, setRoleOverviewLoading] = useState(false)
  const [dashPeriod, setDashPeriod] = useState('current_month') // 'current_month' | 'till_date' | 'custom'
  const [allProgressModal, setAllProgressModal] = useState(null) // { title, filter, leads: [], cfg, isTeam }
  const [paymentDetailLead, setPaymentDetailLead] = useState(null) // { lead, cfg, isTeam, periodLabel }
  const [dashFromDate, setDashFromDate] = useState('')
  const [dashToDate, setDashToDate] = useState('')
  const [dashboardScope, setDashboardScope] = useState(() => (isManagerUser ? 'team' : 'self'))
  const [scheduleRefreshKey, setScheduleRefreshKey] = useState(0)
  const [telegramConnectUrl, setTelegramConnectUrl] = useState('')
  const [waitingTelegramLink, setWaitingTelegramLink] = useState(false)
  const [checkingTelegramLink, setCheckingTelegramLink] = useState(false)
  const [discountNotifications, setDiscountNotifications] = useState([])
  const [myPendingDiscountCount, setMyPendingDiscountCount] = useState(0)

  const loadDiscountNotifications = async () => {
    try {
      const res = await api.getMyDiscountNotifications()
      if (res?.success) {
        setDiscountNotifications(res.notifications || [])
        setMyPendingDiscountCount(res.pendingCount || 0)
      }
    } catch (err) {
      // silent
    }
  }

  useEffect(() => {
    loadDiscountNotifications()
  }, [location.pathname])
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [leads, setLeads] = useState([])
  const [stats, setStats] = useState(null)
  const [actionSummary, setActionSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize] = useState(30)
  const [totalLeadsCount, setTotalLeadsCount] = useState(0)
  const [totalPages, setTotalPages] = useState(1)

  // Student Profile Drawer / Modal & Step Progression Modal
  const [activeStudentModal, setActiveStudentModal] = useState(null)
  const [activeStepLead, setActiveStepLead] = useState(null)
  const [crmMeta, setCrmMeta] = useState(null)

  // Manual Lead Creation Modal State
  const [showManualLeadModal, setShowManualLeadModal] = useState(false)
  const [showShiftsModal, setShowShiftsModal] = useState(false)
  const [shiftRoutingEnabled, setShiftRoutingEnabled] = useState(false)
  const [teamCounselors, setTeamCounselors] = useState([])

  useEffect(() => {
    if (user?.isGroupManager || user?.role === 'manager') {
      api
        .getTeamShifts()
        .then(res => {
          if (res?.success) setShiftRoutingEnabled(Boolean(res.shiftRoutingEnabled))
        })
        .catch(() => {})
    }
  }, [user?.isGroupManager, user?.role])

  useEffect(() => {
    // If manager or has team members, load counselors list
    if (user?.isGroupManager || user?.role === 'manager') {
      api.getSalesReps().then(res => {
        const reps = res?.salesReps || res?.reps || res || []
        if (Array.isArray(reps)) setTeamCounselors(reps)
      }).catch(() => {})
    }
  }, [user])

  // Log Call & Notes Modal (legacy kept for fallback)
  const [callModalLead, setCallModalLead] = useState(null)
  const [callStatus, setCallStatus] = useState('Contacted')
  const [callSubStatus, setCallSubStatus] = useState('Interested - Sent Brochure')
  const [callNote, setCallNote] = useState('')
  const [callbackDateTime, setCallbackDateTime] = useState('')
  const [notification, setNotification] = useState(null)

  useEffect(() => {
    api.getCrmMeta().then(setCrmMeta).catch(() => { })
  }, [])

  const loadRoleOverview = async (scopeOverride, periodOverride = null) => {
    const activeScope = scopeOverride || (isManagerUser ? dashboardScope : 'self')
    const effPeriod = periodOverride?.period || dashPeriod
    const effFrom = periodOverride?.fromDate !== undefined ? periodOverride.fromDate : (effPeriod === 'custom' ? dashFromDate : '')
    const effTo = periodOverride?.toDate !== undefined ? periodOverride.toDate : (effPeriod === 'custom' ? dashToDate : '')
    if (effPeriod === 'custom' && (!effFrom || !effTo)) return
    setRoleOverviewLoading(true)
    try {
      const res = await api.getRoleDashboardOverview(activeScope, {
        period: effPeriod,
        fromDate: effFrom,
        toDate: effTo,
      })
      if (res?.success) {
        setRoleOverview(res)
      }
    } catch (err) {
      console.error('Error loading role dashboard overview:', err)
    } finally {
      setRoleOverviewLoading(false)
    }
  }

  useEffect(() => {
    if (isDashboardView) {
      loadRoleOverview(isManagerUser ? dashboardScope : 'self')
    }
  }, [isDashboardView, dashboardScope, isManagerUser, dashPeriod, dashFromDate, dashToDate])

  const openRoleLeadFilter = nextFilter => {
    const viewingTeam = roleOverview?.meta?.scope === 'team' || (isManagerUser && dashboardScope === 'team')
    setStatusFilter(nextFilter)
    setPage(1)
    navigate(viewingTeam ? '/team' : '/queue')
  }

  useEffect(() => {
    setPage(1)
  }, [location.pathname, statusFilter, searchQuery])

  useEffect(() => {
    if (!isDashboardView) {
      loadData(page)
    }
  }, [location.pathname, page, statusFilter, searchQuery])

  const isLeadAssignedToMe = lead => {
    if (!lead || !user) return false
    if (lead.assignmentStatus !== 'ASSIGNED' || !lead.assignedTo) return false
    const repId = lead.assignedTo.repId ? String(lead.assignedTo.repId) : ''
    const myId = String(user.id || user._id || '')
    if (repId && myId && repId === myId) return true
    if (lead.assignedTo.repName && user.name) {
      return lead.assignedTo.repName.toLowerCase() === user.name.toLowerCase()
    }
    return false
  }

  const loadData = async (targetPage = page, { silent = false } = {}) => {
    if (!silent) setLoading(true)
    try {
      const commonParams = {
        page: targetPage,
        limit: pageSize,
        status: statusFilter !== 'All' ? statusFilter : undefined,
        search: searchQuery.trim() || undefined,
      }
      const leadsPromise = isTeamView
        ? api.getLeads({ ...commonParams, role: 'sales' })
        : api.getLeads({ ...commonParams, repId: user?.id || user?._id || 'sales_01' })

      if (silent) {
        // Silent background poll: ONLY refresh assigned leads, and skip state updates if unchanged (zero visual disturbance)
        const leadsData = await leadsPromise
        const list = Array.isArray(leadsData) ? leadsData : (leadsData?.leads || [])
        const nextTotal = Array.isArray(leadsData) ? list.length : (leadsData?.total ?? list.length)
        const nextTotalPages = Array.isArray(leadsData) ? 1 : (leadsData?.totalPages || 1)
        const newIds = new Set(list.map(l => String(l.id || l._id)))

        let added = 0
        if (knownLeadIdsRef.current && !isTeamView) {
          for (const l of list) {
            const lid = String(l.id || l._id)
            if (!knownLeadIdsRef.current.has(lid)) added++
          }
        }
        knownLeadIdsRef.current = newIds

        const nextSig = list
          .map(l => `${l.id || l._id}:${l.leadStatus || ''}:${l.updatedAt || ''}:${l.formTag || ''}`)
          .join('|')
        const prevSig = leads
          .map(l => `${l.id || l._id}:${l.leadStatus || ''}:${l.updatedAt || ''}:${l.formTag || ''}`)
          .join('|')

        if (nextSig !== prevSig || nextTotal !== totalLeadsCount) {
          setLeads(list)
          setTotalLeadsCount(nextTotal)
          setTotalPages(nextTotalPages)
        }
        if (added > 0) {
          playChime?.()
          showNotify('success', `${added} new lead${added === 1 ? '' : 's'} assigned to you!`)
        }
        return
      }

      const [leadsData, statsData, summaryData] = await Promise.all([
        leadsPromise,
        api.getStats(),
        api.getMyActionSummary(isTeamView ? 'team' : 'self').catch(() => null),
      ])

      const list = Array.isArray(leadsData) ? leadsData : (leadsData?.leads || [])
      knownLeadIdsRef.current = new Set(list.map(l => String(l.id || l._id)))

      setLeads(list)
      setTotalLeadsCount(Array.isArray(leadsData) ? list.length : (leadsData?.total ?? list.length))
      setTotalPages(Array.isArray(leadsData) ? 1 : (leadsData?.totalPages || 1))
      setStats(statsData)
      if (summaryData?.success) setActionSummary(summaryData)
    } catch (err) {
      if (!silent) {
        console.error('Error fetching sales data:', err)
        showNotify('error', 'Failed to load assigned leads')
      }
    } finally {
      if (!silent) setLoading(false)
    }
  }

  // Live auto-sync for newly assigned leads without manual page refresh (pauses when a modal is open)
  useEffect(() => {
    if (isReportsView || isScheduleView || isPublicLinksView || isLeadManagementView || isTeamManagementView) return
    const timer = setInterval(() => {
      if (activeStepLead || activeStudentModal || showManualLeadModal) return
      loadData(page, { silent: true })
    }, 12000)
    return () => clearInterval(timer)
  }, [page, statusFilter, searchQuery, isTeamView, isReportsView, isScheduleView, isPublicLinksView, isLeadManagementView, isTeamManagementView, activeStepLead, activeStudentModal, showManualLeadModal])

  const showNotify = (type, message) => {
    setNotification({ type, message })
    setTimeout(() => setNotification(null), 4000)
  }

  // Pre-fetch unique Telegram deep-link whenever salesperson is not linked yet
  useEffect(() => {
    if (user?.telegramChatId) {
      setTelegramConnectUrl('')
      setWaitingTelegramLink(false)
      return
    }
    api
      .getMyTelegramConnectLink()
      .then(res => {
        if (res?.alreadyLinked) {
          api.checkMyTelegramLinkStatus().then(st => {
            if (st?.user) {
              localStorage.setItem('leadpulse_user', JSON.stringify(st.user))
              onUserUpdated?.(st.user)
            }
          }).catch(() => {})
        } else if (res?.connectUrl) {
          setTelegramConnectUrl(res.connectUrl)
        }
      })
      .catch(() => {})
  }, [user?.id, user?.telegramChatId])

  // Poll automatically after clicking Connect Telegram so once they press Start, Chat ID saves & button hides
  useEffect(() => {
    if (!waitingTelegramLink || user?.telegramChatId) return
    let attempts = 0
    const interval = setInterval(async () => {
      attempts++
      if (attempts > 25) {
        clearInterval(interval)
        setWaitingTelegramLink(false)
        return
      }
      try {
        const res = await api.checkMyTelegramLinkStatus()
        if (res?.linked && res?.user) {
          localStorage.setItem('leadpulse_user', JSON.stringify(res.user))
          onUserUpdated?.(res.user)
          setTelegramConnectUrl('')
          setWaitingTelegramLink(false)
          showNotify('success', 'Telegram connected to your profile successfully!')
          clearInterval(interval)
        }
      } catch (_) {}
    }, 3000)
    return () => clearInterval(interval)
  }, [waitingTelegramLink, user?.telegramChatId])

  const handleCheckTelegramNow = async () => {
    setCheckingTelegramLink(true)
    try {
      const res = await api.checkMyTelegramLinkStatus()
      if (res?.linked && res?.user) {
        localStorage.setItem('leadpulse_user', JSON.stringify(res.user))
        onUserUpdated?.(res.user)
        setTelegramConnectUrl('')
        setWaitingTelegramLink(false)
        showNotify('success', 'Telegram connected to your profile successfully!')
      } else {
        showNotify('error', 'Not linked yet — tap Start in Telegram first, then verify again.')
      }
    } catch (err) {
      showNotify('error', err.message || 'Could not verify link status')
    } finally {
      setCheckingTelegramLink(false)
    }
  }

  const openCallModal = lead => {
    setCallModalLead(lead)
    setCallStatus(lead.status || 'Contacted')
    setCallSubStatus(lead.subStatus || 'Interested - Sent Brochure')
    setCallNote('')
    setCallbackDateTime('')
  }

  const submitCallLog = async e => {
    e.preventDefault()
    if (!callModalLead) return

    try {
      await api.updateLeadStatus(callModalLead.id, {
        status: callStatus,
        subStatus: callSubStatus,
        note: callNote || `Call logged by ${user?.name || 'Sales Rep'} (${callSubStatus})`,
        callbackAt: callbackDateTime || null,
        incrementCallAttempt: true,
        author: user?.name || 'Sales Rep',
      })

      showNotify('success', `Call logged for ${callModalLead.fullName}`)
      setCallModalLead(null)
      await loadData()
    } catch (err) {
      showNotify('error', err.message || 'Failed to log call')
    }
  }

  const quickMarkStatus = async (lead, newStatus, newSubStatus) => {
    try {
      await api.updateLeadStatus(lead.id, {
        status: newStatus,
        subStatus: newSubStatus,
        note: `Quick updated to ${newStatus} (${newSubStatus})`,
        incrementCallAttempt: true,
        author: user?.name || 'Sales Rep',
      })
      showNotify('success', `Status updated: ${newStatus}`)
      await loadData()
    } catch (err) {
      showNotify('error', err.message || 'Failed to update')
    }
  }

  // Leads are already filtered & paginated on backend
  const filteredLeads = leads

  const pendingCallsCount = actionSummary?.pendingCallsCount ?? leads.filter(l => l.status === 'Not Contacted').length
  const todayFollowupsCount = actionSummary?.todayFollowupsCount ?? 0
  const overdueFollowupsCount = actionSummary?.overdueFollowupsCount ?? 0
  const nonConnectCount = actionSummary?.nonConnectCount ?? 0
  const monthlyBusinessCount = actionSummary?.monthlyBusinessCount ?? 0
  const monthlySalesRevenue = actionSummary?.monthlySalesRevenue ?? 0
  const monthlyAdmissionRevenue = actionSummary?.monthlyAdmissionRevenue ?? 0

  return (
    <div className="app-container">
      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* 1. Left Sidebar (Fixed desktop / Slide-over mobile drawer) */}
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
            <img src="/logo-brand-white.png" alt="Futureace Academy Logo" className="brand-logo-img" />
          </div>
          <div className="sidebar-brand-text">
            <h2>CRM</h2>
            <span>Sales Counselor Portal</span>
          </div>
        </div>

        {/* Rep Profile Card */}
        <div style={{ padding: '14px 18px', background: 'rgba(255,255,255,0.06)', margin: '0 12px 14px', borderRadius: 8 }}>
          <div style={{ fontWeight: 700, fontSize: 13, color: '#ffffff' }}>{user?.name || 'Counselor'}</div>
          <div style={{ fontSize: 11, color: '#93c5fd' }}>{user?.title || 'Healthcare Counselor'}</div>
          <div style={{ marginTop: 8, fontSize: 11, color: '#cbd5e1', display: 'flex', justifyContent: 'space-between' }}>
            <span>Active Queue:</span>
            <strong style={{ color: '#00c6ff' }}>{leads.length} Leads</strong>
          </div>
          {!user?.telegramChatId && (
            <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.1)', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <a
                href={telegramConnectUrl || 'https://t.me/Futureace_crm_Bot'}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setWaitingTelegramLink(true)}
                style={{
                  width: '100%',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  padding: '7px 10px',
                  borderRadius: 6,
                  border: '1px solid rgba(56, 189, 248, 0.5)',
                  background: '#0284c7',
                  color: '#ffffff',
                  fontSize: 11,
                  fontWeight: 700,
                  textDecoration: 'none',
                  cursor: 'pointer',
                }}
              >
                <Send size={12} />
                <span>Connect Telegram</span>
              </a>
              {waitingTelegramLink && (
                <button
                  type="button"
                  onClick={handleCheckTelegramNow}
                  disabled={checkingTelegramLink}
                  style={{
                    width: '100%',
                    padding: '5px 8px',
                    borderRadius: 6,
                    border: '1px solid rgba(255,255,255,0.2)',
                    background: 'rgba(255,255,255,0.08)',
                    color: '#cbd5e1',
                    fontSize: 10,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {checkingTelegramLink ? 'Checking...' : 'Pressed Start? Verify Link'}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Nav Items */}
        <nav className="sidebar-nav">
          <div
            className={`nav-item ${isDashboardView ? 'active' : ''}`}
            onClick={() => {
              setMobileMenuOpen(false)
              navigate('/dashboard')
            }}
          >
            <span className="nav-item-icon"><LayoutDashboard size={16} /></span>
            <span>Dashboard Overview</span>
          </div>

          <div
            className={`nav-item ${!isDashboardView && !isTeamView && !isReportsView && !isScheduleView && !isPublicLinksView && !isLeadManagementView && !isTeamManagementView ? 'active' : ''}`}
            onClick={() => {
              setMobileMenuOpen(false)
              navigate('/queue')
            }}
          >
            <span className="nav-item-icon"><PhoneCall size={16} /></span>
            <span>My Outreach Queue</span>
            <span style={{ marginLeft: 'auto', background: '#0284c7', color: '#fff', fontSize: 10, padding: '2px 6px', borderRadius: 10 }}>
              {!isDashboardView && !isTeamView && !isReportsView && !isScheduleView && !isPublicLinksView && !isLeadManagementView && !isTeamManagementView ? leads.length : ''}
            </span>
          </div>

          <div
            className={`nav-item ${isScheduleView ? 'active' : ''}`}
            onClick={() => {
              setMobileMenuOpen(false)
              navigate('/schedule')
            }}
          >
            <span className="nav-item-icon"><Calendar size={16} /></span>
            <span>Contact Schedule</span>
          </div>

          <div
            className={`nav-item ${isReportsView ? 'active' : ''}`}
            onClick={() => {
              setMobileMenuOpen(false)
              navigate('/reports')
            }}
          >
            <span className="nav-item-icon"><BarChart3 size={16} /></span>
            <span>My Reports</span>
          </div>

          {/* Group Manager Team View & Public Form Links */}
          {(user?.isGroupManager || user?.role === 'manager') && (
            <>
              <div
                className={`nav-item ${isTeamView ? 'active' : ''}`}
                onClick={() => {
                  setMobileMenuOpen(false)
                  navigate('/team')
                }}
              >
                <span className="nav-item-icon"><Users size={16} /></span>
                <span>My Team Leads</span>
                <span style={{ marginLeft: 'auto', background: '#8b5cf6', color: '#fff', fontSize: 10, padding: '2px 6px', borderRadius: 10, fontWeight: 700 }}>
                  Manager
                </span>
              </div>
              <div
                className={`nav-item ${isTeamManagementView ? 'active' : ''}`}
                onClick={() => {
                  setMobileMenuOpen(false)
                  navigate('/team-management')
                }}
              >
                <span className="nav-item-icon"><UserPlus size={16} /></span>
                <span>Team Management</span>
              </div>
              <div
                className={`nav-item ${isLeadManagementView ? 'active' : ''}`}
                onClick={() => {
                  setMobileMenuOpen(false)
                  navigate('/lead-management')
                }}
              >
                <span className="nav-item-icon"><Layers size={16} /></span>
                <span>Lead Management</span>
              </div>
              <div
                className={`nav-item ${isPublicLinksView ? 'active' : ''}`}
                onClick={() => {
                  setMobileMenuOpen(false)
                  navigate('/public-links')
                }}
              >
                <span className="nav-item-icon"><Link2 size={16} /></span>
                <span>Public Form Links</span>
              </div>
            </>
          )}
        </nav>

        {/* Logout */}
        <div className="sidebar-footer">
          <AppUpdateMenuControl showNotify={showNotify} />
          <button className="btn-sidebar-logout" onClick={onLogout}>
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* 2. Main Content Area */}
      <main className="main-content">
        <div className="content-area">
          {/* Sleek Minimal Header Row with Hamburger Menu on Mobile and Small Refresh Button */}
          <div className="page-header-row">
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
                  {isDashboardView
                    ? roleOverview?.meta?.scope === 'team'
                      ? 'Team Dashboard Overview'
                      : 'My Dashboard Overview'
                    : isScheduleView
                      ? 'Next Contact & Follow-Up Schedule'
                      : isTeamManagementView
                        ? 'Team Management'
                      : isLeadManagementView
                        ? 'Lead Management'
                      : isPublicLinksView
                        ? 'Shareable Public Form Links'
                        : isReportsView
                          ? 'My Performance Reports'
                          : isTeamView
                            ? 'My Team Leads & Shifts'
                            : 'Admissions Outreach Queue'}
                </h1>
                <p className="page-subtitle">
                  {isDashboardView
                    ? roleOverview?.meta?.scope === 'team'
                      ? `${roleOverview?.meta?.teamName || 'My Team'} • Click any metric to inspect team leads & reports`
                      : 'Your personal lead pipeline & business summary • Click any card for details'
                    : isScheduleView
                      ? 'Daily, Next Day & Custom Date Callback Schedule'
                      : 'Futureace Academy CRM • Instant Dialing & WhatsApp Inquiries'}
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {!user?.telegramChatId && (
                <a
                  href={telegramConnectUrl || 'https://t.me/Futureace_crm_Bot'}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setWaitingTelegramLink(true)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '7px 12px',
                    borderRadius: 6,
                    background: '#0284c7',
                    color: '#ffffff',
                    fontSize: 12,
                    fontWeight: 700,
                    textDecoration: 'none',
                    whiteSpace: 'nowrap',
                  }}
                  title="Open Telegram bot and press Start to link your account"
                >
                  <Send size={13} />
                  <span>Connect Telegram</span>
                </a>
              )}
              <button
                type="button"
                className="btn-pulse"
                onClick={() => setShowManualLeadModal(true)}
                style={{
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  color: '#ffffff',
                  border: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '7px 14px',
                  fontSize: 12,
                  fontWeight: 700,
                  borderRadius: 6,
                  cursor: 'pointer',
                  boxShadow: '0 2px 6px rgba(16, 185, 129, 0.25)',
                }}
                title="Add New Lead Manually"
              >
                <UserPlus size={15} />
                <span>+ Add Lead</span>
              </button>

              <button
                className="btn-refresh-icon"
                onClick={() => {
                  if (isDashboardView) {
                    loadRoleOverview()
                  } else {
                    loadData()
                  }
                  setScheduleRefreshKey(k => k + 1)
                }}
                title="Refresh Data"
              >
                <RefreshCw size={15} className={loading || roleOverviewLoading ? 'animate-spin' : ''} />
              </button>
            </div>
          </div>

          {/* Global Notification Banner */}
          {notification && (
            <div
              style={{
                padding: '12px 18px',
                borderRadius: 6,
                marginBottom: 10,
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                fontSize: 13,
                fontWeight: 500,
                background: notification.type === 'error' ? '#fee2e2' : '#dcfce7',
                color: notification.type === 'error' ? '#991b1b' : '#166534',
              }}
            >
              {notification.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
              <span>{notification.message}</span>
            </div>
          )}
          {/* Dedicated Dashboard Overview (Same 2-Section Layout as Admin, Scoped to Sales Rep or Manager Team) */}
          {isDashboardView ? (
            roleOverviewLoading && !roleOverview ? (
              <div className="template-card">
                <div className="data-loader-container">
                  <div className="data-loader-spinner" />
                  <div className="data-loader-text">Loading Dashboard Overview...</div>
                  <div className="data-loader-sub">Computing real-time lead and business metrics</div>
                </div>
              </div>
            ) : (() => {
              const ov = roleOverview || {}
              const isTeamScope = ov.meta?.scope === 'team'
              const canToggle = Boolean(ov.meta?.canToggleScope)
              const teamReps = ov.teamRepsReport || []
              return (
                <div>
                  {/* Manager Scope Toggle (Only shown when Manager ALSO receives personal sales leads) */}
                  {canToggle && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 10,
                        marginBottom: 18,
                        padding: '10px 14px',
                        borderRadius: 10,
                        background: '#ffffff',
                        border: '1px solid #e2e8f0',
                      }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#334155' }}>
                        Dashboard View Scope:
                        <span style={{ marginLeft: 8, fontWeight: 600, color: '#64748b' }}>
                          {isTeamScope
                            ? `Showing full team metrics (${ov.meta?.teamName || 'My Team'})`
                            : 'Showing your personal assigned leads & revenue only'}
                        </span>
                      </div>
                      <div style={{ display: 'inline-flex', background: '#f1f5f9', padding: 3, borderRadius: 8, gap: 4 }}>
                        <button
                          type="button"
                          onClick={() => setDashboardScope('team')}
                          style={{
                            padding: '6px 14px',
                            borderRadius: 6,
                            border: 'none',
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: 'pointer',
                            background: dashboardScope === 'team' ? '#1b2b6b' : 'transparent',
                            color: dashboardScope === 'team' ? '#ffffff' : '#475569',
                          }}
                        >
                          My Team
                        </button>
                        <button
                          type="button"
                          onClick={() => setDashboardScope('self')}
                          style={{
                            padding: '6px 14px',
                            borderRadius: 6,
                            border: 'none',
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: 'pointer',
                            background: dashboardScope === 'self' ? '#1b2b6b' : 'transparent',
                            color: dashboardScope === 'self' ? '#ffffff' : '#475569',
                          }}
                        >
                          My Own Leads
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Dashboard Date Filter Bar (Default: Current Month) */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 10,
                      marginBottom: 16,
                      padding: '10px 14px',
                      borderRadius: 10,
                      background: '#ffffff',
                      border: '1px solid #e2e8f0',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: '#475569', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Calendar size={14} color="#0284c7" /> Period:
                      </span>
                      {[
                        { id: 'today', label: 'Today' },
                        { id: 'current_month', label: 'Current Month' },
                        { id: 'till_date', label: 'Till Now' },
                        { id: 'custom', label: 'Custom Range' },
                      ].map(opt => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setDashPeriod(opt.id)}
                          style={{
                            padding: '5px 12px',
                            borderRadius: 7,
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: 'pointer',
                            border: dashPeriod === opt.id ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
                            background: dashPeriod === opt.id ? '#0284c7' : '#f8fafc',
                            color: dashPeriod === opt.id ? '#fff' : '#334155',
                          }}
                        >
                          {opt.label}
                        </button>
                      ))}
                      {dashPeriod === 'custom' && (
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <input
                            type="date"
                            value={dashFromDate}
                            onChange={e => setDashFromDate(e.target.value)}
                            style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12 }}
                          />
                          <span style={{ fontSize: 12, color: '#64748b' }}>to</span>
                          <input
                            type="date"
                            value={dashToDate}
                            onChange={e => setDashToDate(e.target.value)}
                            style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12 }}
                          />
                        </div>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 11, color: '#64748b' }}>
                      {ov.meta?.periodLabel && (
                        <span>Showing: <strong style={{ color: '#0f172a' }}>{ov.meta.periodLabel}</strong></span>
                      )}
                    </div>
                  </div>

                  {/* Monthly Incentive & Per-Lead Unlock Progress Card (No Badges) */}
                  {ov.incentiveSummary && (() => {
                    const inc = ov.incentiveSummary
                    const cfg = inc.config || { thresholdAmount: 10000, salesCommissionPct: 10, managerCommissionPct: 5 }
                    const fmtRs = v => `₹${Math.round(Number(v) || 0).toLocaleString('en-IN')}`
                    const showTeamBlock = Boolean(inc.team) && (inc.isManageOnly || isTeamScope)
                    const activeInProgressLeads = showTeamBlock
                      ? (inc.team?.inProgressLeads || [])
                      : (inc.personal?.inProgressLeads || [])
                    const activeEligibleLeads = showTeamBlock
                      ? (inc.team?.eligibleLeads || [])
                      : (inc.personal?.eligibleLeads || [])
                    // Only show leads with > 0% progress inline on dashboard; 0% leads stay in the "Show All Leads Progress" quick report
                    const partialProgressLeads = activeInProgressLeads.filter(l => (Number(l.progressPct) || 0) > 0)
                    const allScopeLeads = [...activeEligibleLeads, ...activeInProgressLeads]

                    const openAllProgress = (initialFilter = 'all', customLeads = null, customTitle = null, customIsTeam = showTeamBlock) => {
                      setAllProgressModal({
                        title: customTitle || (customIsTeam ? `All Team Leads Progress (${inc.team?.teamName || 'My Team'})` : 'All Leads Incentive Progress'),
                        filter: initialFilter,
                        leads: customLeads || allScopeLeads,
                        cfg,
                        isTeam: customIsTeam,
                        periodLabel: inc.periodMeta?.label || 'This Period',
                      })
                    }

                    return (
                      <div
                        style={{
                          marginBottom: 20,
                          background: '#ffffff',
                          borderRadius: 12,
                          border: '1px solid #e2e8f0',
                          padding: '16px 18px',
                          boxShadow: '0 2px 8px rgba(15,23,42,0.04)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                          <div>
                            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6 }}>
                              <IndianRupee size={16} color="#059669" />
                              {inc.isManageOnly
                                ? `Team Incentive Snapshot (${inc.team?.teamName || 'My Team'})`
                                : 'Monthly Incentive & Unlock Progress'}
                            </h3>
                            <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                              Converted / Onboarded leads reaching <strong>{fmtRs(cfg.thresholdAmount)}</strong> cumulative paid unlock incentive
                              {inc.periodMeta?.daysLeftInMonth !== undefined && dashPeriod === 'current_month' && (
                                <span> • Resets in <strong>{inc.periodMeta.daysLeftInMonth} day{inc.periodMeta.daysLeftInMonth === 1 ? '' : 's'}</strong></span>
                              )}
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              onClick={() => openAllProgress('all')}
                              style={{
                                background: '#eff6ff',
                                border: '1px solid #bfdbfe',
                                color: '#1d4ed8',
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                                padding: '6px 12px',
                                borderRadius: 8,
                              }}
                            >
                              Show All Leads Progress ({allScopeLeads.length})
                            </button>
                            <button
                              type="button"
                              onClick={() => navigate('/reports/incentives')}
                              style={{
                                background: 'transparent',
                                border: 'none',
                                color: '#0284c7',
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                                padding: 0,
                              }}
                            >
                              Full Incentive Report <ArrowRight size={13} />
                            </button>
                          </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: 12, marginBottom: partialProgressLeads.length > 0 ? 14 : 0 }}>
                          <div
                            onClick={() =>
                              openAllProgress(
                                'eligible',
                                [...(inc.personal?.eligibleLeads || []), ...(inc.personal?.inProgressLeads || [])],
                                'My Leads Incentive Progress',
                                false
                              )
                            }
                            style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 10, padding: '12px 14px', cursor: 'pointer' }}
                          >
                            <div style={{ fontSize: 11, fontWeight: 700, color: '#166534', display: 'flex', alignItems: 'center', gap: 5 }}>
                              <span>MY INCENTIVE</span>
                              <InfoHint
                                text={`${cfg.salesCommissionPct}% incentive on your own Converted / Onboarded leads reaching ≥ ${fmtRs(cfg.thresholdAmount)} cumulative (separate from Team Incentive).`}
                                color="#166534"
                                size={12}
                                align="left"
                              />
                            </div>
                            <div style={{ fontSize: 22, fontWeight: 800, color: '#14532d', marginTop: 3 }}>
                              {fmtRs(inc.personal?.commissionEarned || 0)}
                            </div>
                            <div style={{ fontSize: 11, color: '#15803d', fontWeight: 600 }}>
                              Eligible: {fmtRs(inc.personal?.eligibleAmount || 0)} ({inc.personal?.eligibleLeadsCount || 0} lead{inc.personal?.eligibleLeadsCount === 1 ? '' : 's'})
                            </div>
                          </div>

                          {inc.team && (
                            <div
                              onClick={() =>
                                openAllProgress(
                                  'eligible',
                                  [...(inc.team?.eligibleLeads || []), ...(inc.team?.inProgressLeads || [])],
                                  `Team Leads Incentive Progress (${inc.team?.teamName || 'My Team'})`,
                                  true
                                )
                              }
                              style={{ background: '#eef2ff', border: '1px solid #c7d2fe', borderRadius: 10, padding: '12px 14px', cursor: 'pointer' }}
                            >
                              <div style={{ fontSize: 11, fontWeight: 700, color: '#3730a3', display: 'flex', alignItems: 'center', gap: 5 }}>
                                <span>TEAM INCENTIVE</span>
                                <InfoHint
                                  text={`${cfg.managerCommissionPct}% incentive on team members' Converted / Onboarded leads reaching ≥ ${fmtRs(cfg.thresholdAmount)} (excludes your own personal leads).`}
                                  color="#3730a3"
                                  size={12}
                                />
                              </div>
                              <div style={{ fontSize: 22, fontWeight: 800, color: '#312e81', marginTop: 3 }}>
                                {fmtRs(inc.team?.managerCommissionEarned || 0)}
                              </div>
                              <div style={{ fontSize: 11, color: '#4338ca', fontWeight: 600 }}>
                                Team Eligible: {fmtRs(inc.team?.eligibleAmount || 0)} ({inc.team?.eligibleLeadsCount || 0} lead{inc.team?.eligibleLeadsCount === 1 ? '' : 's'})
                              </div>
                            </div>
                          )}

                          <div
                            onClick={() => openAllProgress('partial')}
                            style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, padding: '12px 14px', cursor: 'pointer' }}
                          >
                            <div style={{ fontSize: 11, fontWeight: 700, color: '#92400e', display: 'flex', alignItems: 'center', gap: 5 }}>
                              <span>NEAR THRESHOLD</span>
                              <InfoHint
                                text={`Leads with > ₹0 and < ${fmtRs(cfg.thresholdAmount)} collected this period that can reach the incentive threshold.`}
                                color="#92400e"
                                size={12}
                                align="right"
                              />
                            </div>
                            <div style={{ fontSize: 22, fontWeight: 800, color: '#78350f', marginTop: 3 }}>
                              {partialProgressLeads.length}
                            </div>
                            <div style={{ fontSize: 11, color: '#b45309', fontWeight: 600 }}>
                              Possible to reach threshold this month • Click for details →
                            </div>
                          </div>
                        </div>

                        {partialProgressLeads.length > 0 && (
                          <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: 12 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                              <div style={{ fontSize: 12, fontWeight: 700, color: '#334155' }}>
                                Almost Unlocked ({showTeamBlock ? 'Team Leads' : 'My Leads'} • &gt;0% Paid This Month)
                              </div>
                              <span style={{ fontSize: 11, color: '#64748b' }}>Click a lead for payment details</span>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 10 }}>
                              {partialProgressLeads.slice(0, 6).map(l => (
                                <div
                                  key={l.leadId}
                                  onClick={() =>
                                    setPaymentDetailLead({
                                      lead: l,
                                      cfg,
                                      isTeam: showTeamBlock,
                                      periodLabel: inc.periodMeta?.label || 'This Period',
                                    })
                                  }
                                  style={{
                                    background: '#f8fafc',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: 8,
                                    padding: '10px 12px',
                                    cursor: 'pointer',
                                  }}
                                  title="Click to view this month & total payment details"
                                >
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, fontWeight: 700, color: '#0f172a' }}>
                                    <span>{l.fullName}</span>
                                    <span style={{ color: '#0284c7' }}>{l.progressPct}%</span>
                                  </div>
                                  <div style={{ fontSize: 11, color: '#64748b', margin: '2px 0 6px' }}>
                                    Paid this period: <strong>{fmtRs(l.periodPaid)}</strong> / {fmtRs(cfg.thresholdAmount)}
                                    {showTeamBlock && l.assignedRepName ? ` • ${l.assignedRepName}` : ''}
                                  </div>
                                  <div style={{ height: 6, background: '#e2e8f0', borderRadius: 99, overflow: 'hidden', marginBottom: 5 }}>
                                    <div style={{ height: '100%', width: `${l.progressPct}%`, background: '#0284c7', borderRadius: 99 }} />
                                  </div>
                                  <div style={{ fontSize: 11, color: '#b45309', fontWeight: 600 }}>
                                    {fmtRs(l.remainingToUnlock)} more needed this month to unlock {fmtRs(showTeamBlock ? Math.round((cfg.thresholdAmount * cfg.managerCommissionPct) / 100) : l.potentialUnlockCommission)}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })()}

                  {/* Quick Report Modal: Show All Leads Progress */}
                  {allProgressModal && (() => {
                    const mCfg = allProgressModal.cfg || { thresholdAmount: 10000, salesCommissionPct: 10, managerCommissionPct: 5 }
                    const fmtRs = v => `₹${Math.round(Number(v) || 0).toLocaleString('en-IN')}`
                    const allList = allProgressModal.leads || []
                    const counts = {
                      all: allList.length,
                      partial: allList.filter(l => !l.isEligible && (Number(l.progressPct) || 0) > 0).length,
                      zero: allList.filter(l => !l.isEligible && (Number(l.progressPct) || 0) === 0).length,
                      eligible: allList.filter(l => l.isEligible).length,
                    }
                    const visible = allList.filter(l => {
                      if (allProgressModal.filter === 'partial') return !l.isEligible && (Number(l.progressPct) || 0) > 0
                      if (allProgressModal.filter === 'zero') return !l.isEligible && (Number(l.progressPct) || 0) === 0
                      if (allProgressModal.filter === 'eligible') return Boolean(l.isEligible)
                      return true
                    })

                    return (
                      <div
                        className="modal-overlay"
                        style={{ zIndex: 1300 }}
                        onClick={() => setAllProgressModal(null)}
                      >
                        <div
                          className="modal-card"
                          style={{ maxWidth: 740, width: '95%', maxHeight: '85vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
                          onClick={e => e.stopPropagation()}
                        >
                          <div className="modal-header" style={{ background: '#0f172a', color: '#fff', padding: '12px 16px' }}>
                            <div>
                              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>
                                {allProgressModal.title}
                              </h3>
                              <div style={{ fontSize: 11, opacity: 0.85, marginTop: 2 }}>
                                Period: <strong>{allProgressModal.periodLabel}</strong> • Threshold: <strong>{fmtRs(mCfg.thresholdAmount)}</strong> • Click any lead to view this month &amp; total payment details
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setAllProgressModal(null)}
                              style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer', padding: 4 }}
                            >
                              <X size={18} />
                            </button>
                          </div>

                          <div style={{ padding: '10px 16px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            {[
                              { id: 'all', label: `All (${counts.all})` },
                              { id: 'partial', label: `Near Threshold > ₹0 (${counts.partial})` },
                              { id: 'zero', label: `0% Pending (${counts.zero})` },
                              { id: 'eligible', label: `Eligible 100% (${counts.eligible})` },
                            ].map(f => (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => setAllProgressModal(prev => ({ ...prev, filter: f.id }))}
                                style={{
                                  padding: '5px 11px',
                                  borderRadius: 99,
                                  fontSize: 11.5,
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  border: allProgressModal.filter === f.id ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
                                  background: allProgressModal.filter === f.id ? '#eff6ff' : '#fff',
                                  color: allProgressModal.filter === f.id ? '#0369a1' : '#475569',
                                }}
                              >
                                {f.label}
                              </button>
                            ))}
                          </div>

                          <div style={{ padding: 0, overflowY: 'auto', flex: 1 }}>
                            {visible.length === 0 ? (
                              <div style={{ padding: 28, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
                                No leads in this filter.
                              </div>
                            ) : (
                              <table className="leads-table" style={{ width: '100%' }}>
                                <thead>
                                  <tr>
                                    <th>Lead</th>
                                    <th>This Month</th>
                                    <th>Total Paid</th>
                                    <th style={{ minWidth: 165 }}>Progress</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {visible.map(l => {
                                    const pct = Math.min(100, Math.max(0, Number(l.progressPct) || 0))
                                    const txnsCount = Array.isArray(l.transactions) ? l.transactions.length : 0
                                    return (
                                      <tr
                                        key={l.leadId}
                                        onClick={() =>
                                          setPaymentDetailLead({
                                            lead: l,
                                            cfg: mCfg,
                                            isTeam: allProgressModal.isTeam,
                                            periodLabel: allProgressModal.periodLabel,
                                          })
                                        }
                                        style={{ cursor: 'pointer' }}
                                        title="Click to view this month & total payment details"
                                      >
                                        <td>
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
                                              {txnsCount} txn{txnsCount === 1 ? '' : 's'}
                                            </span>
                                          </div>
                                          <div style={{ fontSize: 11, color: '#64748b' }}>
                                            {l.phone}
                                            {allProgressModal.isTeam && l.assignedRepName ? ` • ${l.assignedRepName}` : ''}
                                            {l.courseProgram ? ` • ${l.courseProgram}` : ''}
                                          </div>
                                        </td>
                                        <td style={{ whiteSpace: 'nowrap', fontWeight: 800, color: l.isEligible ? '#059669' : '#0f172a' }}>
                                          {fmtRs(l.periodPaid)}
                                          <span style={{ fontWeight: 500, color: '#64748b', fontSize: 11 }}> / {fmtRs(mCfg.thresholdAmount)}</span>
                                        </td>
                                        <td style={{ whiteSpace: 'nowrap', fontSize: 12, color: '#334155' }}>
                                          <div style={{ fontWeight: 700 }}>{fmtRs(l.lifetimePaid ?? l.periodPaid)}</div>
                                          {l.balanceDue != null && (
                                            <div style={{ fontSize: 10, color: l.balanceDue > 0 ? '#d97706' : '#059669' }}>
                                              Bal: {fmtRs(l.balanceDue)}
                                            </div>
                                          )}
                                        </td>
                                        <td>
                                          {l.isEligible ? (
                                            <span style={{ fontSize: 11, fontWeight: 800, padding: '3px 9px', borderRadius: 12, background: '#dcfce7', color: '#15803d' }}>
                                              Unlocked (100%)
                                            </span>
                                          ) : (
                                            <div>
                                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 700, marginBottom: 3 }}>
                                                <span style={{ color: pct > 0 ? '#0284c7' : '#64748b' }}>{pct}%</span>
                                                <span style={{ color: '#b45309' }}>{fmtRs(l.remainingToUnlock)} left</span>
                                              </div>
                                              <div style={{ height: 6, background: '#e2e8f0', borderRadius: 99, overflow: 'hidden' }}>
                                                <div style={{ height: '100%', width: `${pct}%`, background: pct > 0 ? '#0284c7' : '#cbd5e1', borderRadius: 99 }} />
                                              </div>
                                            </div>
                                          )}
                                        </td>
                                      </tr>
                                    )
                                  })}
                                </tbody>
                              </table>
                            )}
                          </div>

                          <div className="modal-footer" style={{ padding: '10px 16px', justifyContent: 'flex-end' }}>
                            <button type="button" className="btn-pulse-secondary" onClick={() => setAllProgressModal(null)}>
                              Close
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  })()}

                  {/* Lead Payment Modal: This Month & Total Info + All Transactions */}
                  {paymentDetailLead && (() => {
                    const l = paymentDetailLead.lead
                    const mCfg = paymentDetailLead.cfg || { thresholdAmount: 10000, salesCommissionPct: 10, managerCommissionPct: 5 }
                    const fmtRs = v => `₹${Math.round(Number(v) || 0).toLocaleString('en-IN')}`
                    const txns = Array.isArray(l.transactions) ? l.transactions : []
                    const effectiveFee = l.agreedAmount != null ? l.agreedAmount : l.courseFees
                    const pct = Math.min(100, Math.max(0, Number(l.progressPct) || 0))

                    return (
                      <div
                        className="modal-overlay"
                        style={{ zIndex: 1350 }}
                        onClick={() => setPaymentDetailLead(null)}
                      >
                        <div
                          className="modal-card"
                          style={{ maxWidth: 640, width: '95%', maxHeight: '85vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
                          onClick={e => e.stopPropagation()}
                        >
                          <div className="modal-header" style={{ background: '#0f172a', color: '#fff', padding: '12px 16px' }}>
                            <div>
                              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>
                                Payment Details — {l.fullName}
                              </h3>
                              <div style={{ fontSize: 11, opacity: 0.85, marginTop: 2 }}>
                                {l.phone}
                                {l.courseProgram ? ` • ${l.courseProgram}` : ''}
                                {l.leadStatus ? ` • ${l.leadStatus}` : ''}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setPaymentDetailLead(null)}
                              style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer', padding: 4 }}
                            >
                              <X size={18} />
                            </button>
                          </div>

                          <div style={{ padding: 16, overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 14 }}>
                            {/* This Month vs Total Info Cards */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
                              <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 10, padding: '12px 14px' }}>
                                <div style={{ fontSize: 11, fontWeight: 700, color: '#166534', textTransform: 'uppercase' }}>
                                  This Period ({paymentDetailLead.periodLabel})
                                </div>
                                <div style={{ fontSize: 20, fontWeight: 800, color: '#14532d', marginTop: 4 }}>
                                  {fmtRs(l.periodPaid)}
                                  <span style={{ fontSize: 12, fontWeight: 600, color: '#15803d' }}> / {fmtRs(mCfg.thresholdAmount)}</span>
                                </div>
                                <div style={{ height: 6, background: '#dcfce7', borderRadius: 99, overflow: 'hidden', margin: '8px 0 6px' }}>
                                  <div style={{ height: '100%', width: `${pct}%`, background: l.isEligible ? '#16a34a' : '#0284c7', borderRadius: 99 }} />
                                </div>
                                <div style={{ fontSize: 11.5, fontWeight: 600, color: l.isEligible ? '#15803d' : '#b45309' }}>
                                  {l.isEligible
                                    ? `Unlocked (${pct}%) • Incentive: ${fmtRs(paymentDetailLead.isTeam ? l.managerCommission : l.salesCommission)}`
                                    : `${pct}% • ${fmtRs(l.remainingToUnlock)} more needed this month`}
                                </div>
                              </div>

                              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 14px' }}>
                                <div style={{ fontSize: 11, fontWeight: 700, color: '#475569', textTransform: 'uppercase' }}>
                                  Total Payment Info (All-Time)
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8, fontSize: 12 }}>
                                  <div>
                                    <div style={{ fontSize: 10.5, color: '#64748b' }}>Total Paid</div>
                                    <div style={{ fontWeight: 800, color: '#0f172a', fontSize: 15 }}>{fmtRs(l.lifetimePaid ?? l.periodPaid)}</div>
                                  </div>
                                  <div>
                                    <div style={{ fontSize: 10.5, color: '#64748b' }}>Agreed Fee</div>
                                    <div style={{ fontWeight: 800, color: '#334155', fontSize: 15 }}>
                                      {effectiveFee != null ? fmtRs(effectiveFee) : '—'}
                                    </div>
                                  </div>
                                  <div>
                                    <div style={{ fontSize: 10.5, color: '#64748b' }}>Balance Due</div>
                                    <div style={{ fontWeight: 800, color: l.balanceDue > 0 ? '#d97706' : '#059669' }}>
                                      {l.balanceDue != null ? fmtRs(l.balanceDue) : '—'}
                                    </div>
                                  </div>
                                  <div>
                                    <div style={{ fontSize: 10.5, color: '#64748b' }}>Transactions</div>
                                    <div style={{ fontWeight: 800, color: '#4f46e5' }}>{txns.length}</div>
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* All Transactions Table */}
                            <div>
                              <div style={{ fontSize: 12, fontWeight: 800, color: '#0f172a', marginBottom: 8 }}>
                                All Transactions ({txns.length})
                              </div>
                              {txns.length === 0 ? (
                                <div style={{ padding: 18, textAlign: 'center', color: '#64748b', fontSize: 12, background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                                  No payment receipts recorded yet for this lead.
                                </div>
                              ) : (
                                <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, overflow: 'hidden', background: '#fff' }}>
                                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                                    <thead>
                                      <tr style={{ background: '#f1f5f9', color: '#475569', textAlign: 'left' }}>
                                        <th style={{ padding: '7px 10px', fontWeight: 700 }}>Date</th>
                                        <th style={{ padding: '7px 10px', fontWeight: 700 }}>Mode</th>
                                        <th style={{ padding: '7px 10px', fontWeight: 700 }}>Ref / Note</th>
                                        <th style={{ padding: '7px 10px', fontWeight: 700 }}>Recorded By</th>
                                        <th style={{ padding: '7px 10px', fontWeight: 700, textAlign: 'right' }}>Amount</th>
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
                                              {t.inPeriod ? 'This Period' : 'Other Period'}
                                            </span>
                                          </td>
                                          <td style={{ padding: '7px 10px', fontWeight: 600, color: '#334155' }}>{t.paymentMode || '—'}</td>
                                          <td style={{ padding: '7px 10px', color: '#475569' }}>
                                            {t.referenceNo && <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#0f172a' }}>{t.referenceNo}</div>}
                                            {t.note && <div style={{ fontSize: 11, color: '#64748b' }}>{t.note}</div>}
                                            {!t.referenceNo && !t.note && <span style={{ color: '#94a3b8' }}>—</span>}
                                          </td>
                                          <td style={{ padding: '7px 10px', color: '#475569' }}>{t.recordedBy || 'System'}</td>
                                          <td style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 800, color: t.inPeriod ? '#059669' : '#64748b', whiteSpace: 'nowrap' }}>
                                            {fmtRs(t.amount)}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="modal-footer" style={{ padding: '10px 16px', justifyContent: 'flex-end' }}>
                            <button type="button" className="btn-pulse-secondary" onClick={() => setPaymentDetailLead(null)}>
                              Close
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  })()}

                  {/* SECTION 1: MY LEAD DASHBOARD */}
                  <div style={{ marginBottom: 22 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: '#0f172a', letterSpacing: '-0.01em' }}>
                          {isTeamScope ? 'Team Lead Dashboard' : 'My Lead Dashboard'}
                        </h3>
                        <span style={{ fontSize: 11, fontWeight: 600, color: '#64748b', background: '#f1f5f9', padding: '2px 8px', borderRadius: 99 }}>
                          Click any card to inspect leads
                        </span>
                      </div>
                      {isManagerUser && (
                        <button
                          type="button"
                          onClick={() => navigate('/reports/status')}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: '#0284c7',
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            padding: 0,
                          }}
                        >
                          Lead Status Report <ArrowRight size={13} />
                        </button>
                      )}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
                      {[
                        {
                          title: 'New Leads',
                          value: ov.newLeadsCount || 0,
                          color: '#7c3aed',
                          sub: 'Fresh leads awaiting first step',
                          info: isTeamScope
                            ? 'Leads assigned to your team currently in NEW LEAD status.'
                            : 'Your assigned leads currently in NEW LEAD status awaiting first outreach.',
                          onClick: () => openRoleLeadFilter('NEW LEAD'),
                        },
                        {
                          title: 'Leads Assigned',
                          value: ov.assignedCount || 0,
                          color: '#0284c7',
                          sub: isTeamScope
                            ? `Across ${teamReps.length || ov.meta?.teamMemberCount || 0} team counselors`
                            : 'Total active leads in your queue',
                          info: isTeamScope
                            ? 'Total active leads assigned across your team.'
                            : 'Total active leads assigned to you.',
                          onClick: () => openRoleLeadFilter('All'),
                        },
                        {
                          title: 'Connected Leads',
                          value: ov.contactedCount || 0,
                          color: '#10b981',
                          sub: `${ov.contactRate || 0}% overall contact rate`,
                          info: 'Assigned leads successfully connected / contacted.',
                          onClick: () => openRoleLeadFilter('Contacted'),
                        },
                        {
                          title: 'Non-Connected',
                          value: ov.nonConnectCount || 0,
                          color: '#f59e0b',
                          sub: 'Ringing, busy, or unreachable',
                          info: 'Leads currently in NON-CONNECT status awaiting retry.',
                          onClick: () => openRoleLeadFilter('NON-CONNECT'),
                        },
                        {
                          title: 'Non Prospect',
                          value: ov.nonProspectCount || 0,
                          color: '#64748b',
                          sub: 'Not eligible or wrong domain',
                          info: 'Leads marked NON PROSPECT (end of cycle).',
                          onClick: () => openRoleLeadFilter('NON PROSPECT'),
                        },
                        {
                          title: 'Hot',
                          value: ov.hotCount || 0,
                          color: '#dc2626',
                          sub: 'High-intent admission prospects',
                          info: 'Leads currently classified in HOT status.',
                          onClick: () => openRoleLeadFilter('HOT'),
                        },
                        {
                          title: 'Warm',
                          value: ov.warmCount || 0,
                          color: '#ea580c',
                          sub: 'Moderate interest / follow-up',
                          info: 'Leads currently classified in WARM status.',
                          onClick: () => openRoleLeadFilter('WARM'),
                        },
                        {
                          title: 'Cold',
                          value: ov.coldCount || 0,
                          color: '#2563eb',
                          sub: 'Low urgency / future intake',
                          info: 'Leads currently classified in COLD status.',
                          onClick: () => openRoleLeadFilter('COLD'),
                        },
                        {
                          title: 'Lost',
                          value: ov.lostCount || 0,
                          color: '#991b1b',
                          sub: 'Declined / lost pool',
                          info: isTeamScope
                            ? 'Team leads currently marked LOST (moved to Lost Pool).'
                            : 'Your leads marked LOST (moved to Lost Pool).',
                          onClick: () => {
                            if (user?.isGroupManager || user?.role === 'manager') {
                              navigate('/reports/recycle')
                            }
                          },
                        },
                      ].map(card => (
                        <div
                          key={card.title}
                          className="stage-stat-card"
                          style={{ borderLeft: `4px solid ${card.color}`, cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
                          onClick={card.onClick}
                        >
                          <div>
                            <div className="stage-stat-title" style={{ display: 'flex', alignItems: 'center' }}>
                              <span>{card.title}</span>
                              <InfoHint text={card.info} />
                            </div>
                            <div className="stage-stat-value" style={{ color: card.color }}>{card.value}</div>
                          </div>
                          <div className="stage-stat-sub" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginTop: 6 }}>
                            <span>{card.sub}</span>
                            <ArrowRight size={12} style={{ color: '#94a3b8', flexShrink: 0 }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* SECTION 2: MY BUSINESS DASHBOARD */}
                  <div style={{ marginBottom: 22 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: '#0f172a', letterSpacing: '-0.01em' }}>
                          {isTeamScope ? 'Team Business Dashboard' : 'My Business Dashboard'}
                        </h3>
                        <span style={{ fontSize: 11, fontWeight: 600, color: '#047857', background: '#ecfdf5', padding: '2px 8px', borderRadius: 99 }}>
                          Click any card for extended report
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate('/reports/business')}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#059669',
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          padding: 0,
                        }}
                      >
                        Open Business Report <ArrowRight size={13} />
                      </button>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
                      <div
                        className="stage-stat-card"
                        style={{ borderLeft: '4px solid #4f46e5', cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
                        onClick={() => navigate('/reports/business')}
                      >
                        <div>
                          <div className="stage-stat-title" style={{ display: 'flex', alignItems: 'center' }}>
                            <span>Aggregate Business</span>
                            <InfoHint text="Unique leads across Qualified + Converted + Onboarded milestones with total Course Fees turnover." />
                          </div>
                          <div className="stage-stat-value" style={{ color: '#4f46e5', fontSize: 22 }}>
                            {ov.aggregateBusinessCount || 0}
                            <span style={{ fontSize: 13, fontWeight: 700, color: '#475569', marginLeft: 6 }}>leads</span>
                          </div>
                        </div>
                        <div className="stage-stat-sub" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginTop: 6 }}>
                          <span>Turnover: <strong>{formatINR(ov.businessTurnover || 0)}</strong></span>
                          <ArrowRight size={12} style={{ color: '#94a3b8', flexShrink: 0 }} />
                        </div>
                      </div>

                      <div
                        className="stage-stat-card"
                        style={{ borderLeft: '4px solid #0284c7', cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
                        onClick={() => navigate(isManagerUser ? '/reports/conversion' : '/reports/business')}
                      >
                        <div>
                          <div className="stage-stat-title" style={{ display: 'flex', alignItems: 'center' }}>
                            <span>Lead Conversion</span>
                            <InfoHint text="Calculation: (Aggregate Business Counts ÷ Effective Assigned Leads [excl. Non-Prospect & Non-Connect]) × 100" />
                          </div>
                          <div className="stage-stat-value" style={{ color: '#0284c7', fontSize: 24 }}>
                            {ov.leadConversionRate || 0}%
                          </div>
                        </div>
                        <div className="stage-stat-sub" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginTop: 6 }}>
                          <span>
                            <strong>{ov.aggregateBusinessCount || 0}</strong> business /{' '}
                            <strong>{Math.max(0, (ov.assignedCount || 0) - (ov.nonProspectCount || 0) - (ov.nonConnectCount || 0))}</strong> eligible
                          </span>
                          <ArrowRight size={12} style={{ color: '#94a3b8', flexShrink: 0 }} />
                        </div>
                      </div>

                      <div
                        className="stage-stat-card"
                        style={{ borderLeft: '4px solid #0e7490', cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
                        onClick={() => navigate(isManagerUser ? '/reports/conversion' : '/reports/business')}
                      >
                        <div>
                          <div className="stage-stat-title" style={{ display: 'flex', alignItems: 'center' }}>
                            <span>Business Conversion</span>
                            <InfoHint text="Calculation: (Onboarded Counts ÷ Aggregate Business Counts) × 100" />
                          </div>
                          <div className="stage-stat-value" style={{ color: '#0e7490', fontSize: 24 }}>
                            {ov.businessConversionRate || 0}%
                          </div>
                        </div>
                        <div className="stage-stat-sub" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginTop: 6 }}>
                          <span><strong>{ov.onboardedCount || 0}</strong> onboarded / <strong>{ov.aggregateBusinessCount || 0}</strong> business</span>
                          <ArrowRight size={12} style={{ color: '#94a3b8', flexShrink: 0 }} />
                        </div>
                      </div>

                      <div
                        className="stage-stat-card"
                        style={{ borderLeft: '4px solid #10b981', cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
                        onClick={() => navigate(isManagerUser ? '/reports/finance' : '/reports/business')}
                      >
                        <div>
                          <div className="stage-stat-title" style={{ display: 'flex', alignItems: 'center' }}>
                            <span>Sales Revenue</span>
                            <InfoHint text="Calculation: Total Counts & Collected Revenue from Qualified + Converted + Onboarded leads." />
                          </div>
                          <div className="stage-stat-value" style={{ color: '#059669', fontSize: 22 }}>
                            {formatINR(ov.salesRevenue || 0)}
                          </div>
                        </div>
                        <div className="stage-stat-sub" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginTop: 6 }}>
                          <span><strong>{ov.salesRevenueCount || 0}</strong> leads • Turnover: <strong>{formatINR(ov.businessTurnover || 0)}</strong></span>
                          <ArrowRight size={12} style={{ color: '#94a3b8', flexShrink: 0 }} />
                        </div>
                      </div>

                      <div
                        className="stage-stat-card"
                        style={{ borderLeft: '4px solid #16a34a', cursor: 'pointer', background: '#f0fdf4', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
                        onClick={() => navigate(isManagerUser ? '/reports/admission-revenue' : '/reports/business')}
                      >
                        <div>
                          <div className="stage-stat-title" style={{ color: '#047857', display: 'flex', alignItems: 'center' }}>
                            <span>Admission Revenue</span>
                            <InfoHint text="Calculation: Total Counts & Collected Revenue from Converted + Onboarded admissions." color="#047857" align="right" />
                          </div>
                          <div className="stage-stat-value" style={{ color: '#059669', fontSize: 22 }}>
                            {formatINR(ov.admissionRevenue || 0)}
                          </div>
                        </div>
                        <div className="stage-stat-sub" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginTop: 6 }}>
                          <span><strong>{ov.admissionCount || 0}</strong> admissions • Fees: <strong>{formatINR(ov.admissionTurnover || 0)}</strong></span>
                          <ArrowRight size={12} style={{ color: '#047857', flexShrink: 0 }} />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Team Counselors Quick Snapshot (Group Manager Team View Only) */}
                  {isTeamScope && teamReps.length > 0 && (
                    <div className="template-card">
                      <div className="template-card-header">
                        <h3>My Team Counselors Quick Snapshot</h3>
                        <button
                          className="header-badge"
                          style={{ cursor: 'pointer', border: 'none' }}
                          onClick={() => navigate('/reports/counselors')}
                        >
                          View Detailed Leaderboard →
                        </button>
                      </div>
                      <div className="template-card-body" style={{ padding: 0 }}>
                        <table className="reps-table">
                          <thead>
                            <tr>
                              <th>Counselor</th>
                              <th>Specialty Territory</th>
                              <th>Active (Total)</th>
                              <th>Contacted</th>
                              <th>Contact Rate %</th>
                              <th style={{ color: '#047857' }}>
                                Admission Revenue
                                <InfoHint text="Collected revenue & fees from Converted + Onboarded admissions." color="#047857" align="right" />
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {teamReps.map(rep => (
                              <tr key={rep.id}>
                                <td>
                                  <div style={{ display: 'flex', alignItems: 'center' }}>
                                    <span className="rep-avatar">{rep.avatar}</span>
                                    <div style={{ fontWeight: 600 }}>{rep.name}</div>
                                  </div>
                                </td>
                                <td style={{ fontSize: 12, color: '#475569' }}>{rep.specialty}</td>
                                <td>
                                  <span style={{ fontWeight: 800, color: '#047857', fontSize: 14 }}>
                                    {rep.activeCount ?? 0}
                                  </span>
                                  <span style={{ fontSize: 11, color: '#64748b', fontWeight: 600, marginLeft: 5 }}>
                                    ({rep.totalAssigned || 0})
                                  </span>
                                </td>
                                <td style={{ color: '#166534', fontWeight: 600 }}>{rep.contactedCount || 0}</td>
                                <td>
                                  <span style={{ fontWeight: 700, color: '#10b981' }}>{rep.contactRate || 0}%</span>
                                </td>
                                <td style={{ fontSize: 12 }}>
                                  <div style={{ fontWeight: 800, color: '#059669' }}>
                                    {formatINR(rep.admissionRevenue || 0)}
                                  </div>
                                  <div style={{ fontSize: 11, color: '#64748b' }}>
                                    {rep.admissionCount || 0} adm. • Fees: {formatINR(rep.admissionTurnover || 0)}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )
            })()
          ) : isScheduleView ? (
            <FollowupScheduleView
              isAdmin={false}
              currentUser={user}
              refreshKey={scheduleRefreshKey}
              onOpenStep={setActiveStepLead}
              onOpenProfile={setActiveStudentModal}
              onQuickDial={lead => quickMarkStatus(lead, lead.status, 'Call Initiated')}
              showNotify={showNotify}
            />
          ) : isTeamManagementView && (user?.isGroupManager || user?.role === 'manager') ? (
            <ManagerTeamManagementView showNotify={showNotify} />
          ) : isLeadManagementView && (user?.isGroupManager || user?.role === 'manager') ? (
            <LeadManagementView
              isAdmin={false}
              salesReps={roleOverview?.teamRepsReport || []}
              showNotify={showNotify}
            />
          ) : isPublicLinksView && (user?.isGroupManager || user?.role === 'manager') ? (
            <PublicLinksView
              crmMeta={crmMeta}
              showToast={(msg, type) => showNotify(type || 'success', msg)}
            />
          ) : isReportsView ? (
            salesReportSlug === 'referrals' ? (
              <div>
                <div style={{ marginBottom: 14 }}>
                  <button
                    type="button"
                    onClick={() => navigate('/reports')}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#0284c7',
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: 0,
                    }}
                  >
                    <ArrowLeft size={16} />
                    <span>Back to Reports Hub</span>
                  </button>
                </div>
                <ReferralDashboard
                  onOpenLeadProfile={async leadId => {
                    try {
                      const res = await api.getLeadById(leadId)
                      if (res.lead) setActiveStudentModal(res.lead)
                    } catch (err) {
                      showNotify('error', 'Could not open lead profile')
                    }
                  }}
                  showNotify={showNotify}
                />
              </div>
            ) : salesReportSlug === 'admission-revenue' && (user?.isGroupManager || user?.role === 'manager') ? (
              <AdmissionRevenueReportView
                isAdmin={false}
                isManager={true}
                onBack={() => navigate('/reports')}
                showNotify={showNotify}
              />
            ) : salesReportSlug === 'discounts' && (user?.isGroupManager || user?.role === 'manager') ? (
              <DiscountReportView
                isManagerScoped={true}
                onBack={() => navigate('/reports')}
                showNotify={showNotify}
              />
            ) : salesReportSlug === 'response-sla' && (user?.isGroupManager || user?.role === 'manager') ? (
              <ResponseSlaReportView
                isManagerScoped={true}
                onBack={() => navigate('/reports')}
                showNotify={showNotify}
              />
            ) : salesReportSlug === 'incentives' ? (
              <IncentiveReportView
                isAdmin={false}
                isManager={Boolean(user?.isGroupManager || user?.role === 'manager')}
                onBack={() => navigate('/reports')}
                showNotify={showNotify}
              />
            ) : salesReportSlug === 'overtime' && (user?.isGroupManager || user?.role === 'manager') ? (
              <div>
                <div style={{ marginBottom: 14 }}>
                  <button
                    type="button"
                    className="btn-pulse-secondary"
                    onClick={() => navigate('/reports')}
                    style={{ fontSize: 12, padding: '6px 12px', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                  >
                    <ArrowLeft size={14} /> <span>All Reports</span>
                  </button>
                </div>
                <OvertimeReportView showToast={(msg, type) => showNotify(type || 'success', msg)} />
              </div>
            ) : salesReportSlug === 'demographics' && (user?.isGroupManager || user?.role === 'manager') ? (
              <div>
                <div style={{ marginBottom: 14 }}>
                  <button
                    type="button"
                    className="btn-pulse-secondary"
                    onClick={() => navigate('/reports')}
                    style={{ fontSize: 12, padding: '6px 12px', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                  >
                    <ArrowLeft size={14} /> <span>All Reports</span>
                  </button>
                </div>
                <DemographicsReportView showToast={(msg, type) => showNotify(type || 'success', msg)} />
              </div>
            ) : salesReportSlug === 'schedule' && (user?.isGroupManager || user?.role === 'manager') ? (
              <FollowupScheduleView
                isAdmin={true}
                salesReps={teamCounselors}
                currentUser={user}
                refreshKey={scheduleRefreshKey}
                onBack={() => navigate('/reports')}
                onOpenStep={lead => setActiveStepLead(lead)}
                onOpenProfile={lead => setActiveStudentModal(lead)}
                showNotify={showNotify}
              />
            ) : ['business', 'conversion', 'status'].includes(salesReportSlug) &&
              (salesReportSlug === 'business' || user?.isGroupManager || user?.role === 'manager') ? (
              <FrdReportsView
                reportType={salesReportSlug}
                isAdmin={Boolean(user?.isGroupManager || user?.role === 'manager')}
                onBack={() => navigate('/reports')}
                showNotify={showNotify}
              />
            ) : ['heat', 'groups', 'lifecycle', 'recycle', 'finance', 'counselors'].includes(salesReportSlug) &&
              (user?.isGroupManager || user?.role === 'manager') ? (
              <AdminAdvancedReports
                salesReps={teamCounselors}
                forcedSubTab={salesReportSlug}
                onBack={() => navigate('/reports')}
                onInspectLeadById={async leadId => {
                  try {
                    const res = await api.getLeadById(leadId)
                    if (res.lead) setActiveStepLead(res.lead)
                  } catch (err) {
                    showNotify('error', 'Could not open lead')
                  }
                }}
                onRefreshParent={loadData}
                showNotify={showNotify}
              />
            ) : (
              <div>
                <div className="pool-action-bar" style={{ marginBottom: 18 }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
                      {user?.isGroupManager || user?.role === 'manager'
                        ? 'Group Management Reports & Analytics Hub'
                        : 'My Performance Reports'}
                    </h3>
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                      {user?.isGroupManager || user?.role === 'manager'
                        ? 'Full report suite scoped to your managed group & team members.'
                        : 'Select a report card to open your dedicated Business Turnover, Conversion, or Referral Intelligence report.'}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 16 }}>
                  {(user?.isGroupManager || user?.role === 'manager'
                    ? [
                        {
                          slug: 'business',
                          title: 'Business Report (FRD 7.1)',
                          desc: 'Group-wise Leads Allocated, Unique Aggregate Business Count, Course Fees (Turnover), Actual Paid Revenue, and Qualified / Converted / Onboarded splits.',
                          color: '#059669',
                          bg: '#ecfdf5',
                          Icon: IndianRupee,
                        },
                        {
                          slug: 'admission-revenue',
                          title: 'Sales Advisor Admission Revenue Report',
                          desc: 'Per-advisor Admission Revenue (Converted + Onboarded) with fees, collected revenue, pending balance, monthly trend, and student drill-down.',
                          color: '#047857',
                          bg: '#f0fdf4',
                          Icon: IndianRupee,
                        },
                        {
                          slug: 'conversion',
                          title: 'Lead Conversion Report (FRD 7.2)',
                          desc: 'Monthly and till-date conversion ratios across Aggregate, Qualified, Converted, and Onboarded milestones for your group.',
                          color: '#0284c7',
                          bg: '#f0f9ff',
                          Icon: TrendingUp,
                        },
                        {
                          slug: 'status',
                          title: 'Lead Status Report (FRD 7.3)',
                          desc: 'Distribution of group leads across HOT, WARM, COLD, LOST, NON-CONNECT, NON PROSPECT & Other statuses.',
                          color: '#dc2626',
                          bg: '#fef2f2',
                          Icon: BarChart3,
                        },
                        {
                          slug: 'discounts',
                          title: 'Discount Report (Agreed vs Standard)',
                          desc: 'Track monthly discounts given across your group by Sales Rep, Group Manager, and who authorized each discount.',
                          color: '#be185d',
                          bg: '#fdf2f8',
                          Icon: Tag,
                        },
                        {
                          slug: 'response-sla',
                          title: 'Round-Robin to First Contact SLA',
                          desc: 'Track your team response times across IST windows: 9 AM–5 PM (P1), 5 PM–8 PM (P2), Sunday Holiday (Relaxed), Other Hours & Paused Dates.',
                          color: '#0284c7',
                          bg: '#f0f9ff',
                          Icon: Clock,
                        },
                        {
                          slug: 'shift-schedule-modal',
                          title: 'Shift Routing & Active Time Sets (IST)',
                          desc: 'Enable or disable Shift-Based Round-Robin (Off by default) and configure custom active Time Sets per advisor (e.g. Timeset 1, Timeset 2, Timeset 3).',
                          color: shiftRoutingEnabled ? '#059669' : '#475569',
                          bg: shiftRoutingEnabled ? '#ecfdf5' : '#f1f5f9',
                          actionLabel: 'Configure Shift Modal',
                          isModalTrigger: true,
                          Icon: Clock,
                        },
                        {
                          slug: 'overtime',
                          title: 'Shift & Active Time Sets Report',
                          desc: 'Track leads dynamically across each team member’s custom Active Time Sets and Outside Time Sets.',
                          color: '#4f46e5',
                          bg: '#eef2ff',
                          Icon: Clock,
                        },
                        {
                          slug: 'demographics',
                          title: 'Lead Demographics & Source Report',
                          desc: 'Time-filtered & Source-filtered demographics with New Leads breakdown across Instagram, Facebook, College, Workshop & more.',
                          color: '#0369a1',
                          bg: '#f0f9ff',
                          Icon: PieChart,
                        },
                        {
                          slug: 'schedule',
                          title: 'Follow-Up & Next Contact Schedule',
                          desc: 'View daily, upcoming, and overdue follow-up schedules for your team.',
                          color: '#0284c7',
                          bg: '#f0f9ff',
                          Icon: Calendar,
                        },
                        {
                          slug: 'heat',
                          title: 'Hot / Warm / Cold Classification',
                          desc: 'Heat tier donut chart, category breakdown, and searchable leads table for your group.',
                          color: '#ea580c',
                          bg: '#fff7ed',
                          Icon: Flame,
                        },
                        {
                          slug: 'groups',
                          title: 'Group-Wise Performance Report',
                          desc: 'Group lead volume, Hot/Warm/Cold split, milestone conversions, course fees, and collections.',
                          color: '#4f46e5',
                          bg: '#eef2ff',
                          Icon: Building2,
                        },
                        {
                          slug: 'lifecycle',
                          title: '10-Status Lifecycle Funnel',
                          desc: 'End-to-end visual funnel across all 10 canonical lead lifecycle statuses for your team.',
                          color: '#0e7490',
                          bg: '#ecfeff',
                          Icon: Activity,
                        },
                        {
                          slug: 'recycle',
                          title: 'Lost Business & Recycle Queue',
                          desc: 'Lost reason breakdown and lost cycle tracking for your group.',
                          color: '#991b1b',
                          bg: '#fef2f2',
                          Icon: RotateCcw,
                        },
                        {
                          slug: 'finance',
                          title: 'Program & Milestone Financials',
                          desc: 'Total Course Fees vs Actual Collected vs Pending Balance by Business Milestone and Program.',
                          color: '#15803d',
                          bg: '#f0fdf4',
                          Icon: PieChart,
                        },
                        {
                          slug: 'counselors',
                          title: 'Counselor Performance Matrix',
                          desc: 'Advisor-by-advisor performance table for your group members.',
                          color: '#1b2b6b',
                          bg: '#eff6ff',
                          Icon: Users,
                        },
                        {
                          slug: 'referrals',
                          title: 'Referral Intelligence & Class Teachers',
                          desc: 'Track student, alumni, and lead referrals, ongoing student class teachers, and class teacher leaderboard.',
                          color: '#7c3aed',
                          bg: '#f5f3ff',
                          Icon: Share2,
                        },
                        {
                          slug: 'incentives',
                          title: 'Monthly Incentive Report',
                          desc: 'Track monthly receipt-based 5% team override & 10% personal incentive payouts and per-lead unlock progress.',
                          color: '#059669',
                          bg: '#ecfdf5',
                          Icon: IndianRupee,
                        },
                      ]
                    : [
                        {
                          slug: 'business',
                          title: 'My Business Report',
                          desc: 'Track your Leads Allocated, Lead Conversion, Aggregate Business, Sales Revenue, Admission Revenue, and Qualified / Converted / Onboarded splits.',
                          color: '#059669',
                          bg: '#ecfdf5',
                          Icon: IndianRupee,
                        },
                        {
                          slug: 'incentives',
                          title: 'My Monthly Incentive',
                          desc: 'Track your monthly eligible collections (≥ threshold), 10% incentive earned, and remaining amount needed per lead.',
                          color: '#047857',
                          bg: '#f0fdf4',
                          Icon: IndianRupee,
                        },
                        {
                          slug: 'referrals',
                          title: 'Referral Intelligence & Demographics',
                          desc: 'Track student, alumni, and lead referral sources, demographics across custom dates/months, leaderboard, and conversion revenue.',
                          color: '#7c3aed',
                          bg: '#f5f3ff',
                          Icon: Share2,
                        },
                      ]
                  ).map(card => {
                    const CardIcon = card.Icon
                    return (
                      <div
                        key={card.slug}
                        className="template-card"
                        onClick={() => {
                          if (card.isModalTrigger) {
                            setShowShiftsModal(true)
                          } else {
                            navigate(`/reports/${card.slug}`)
                          }
                        }}
                        style={{
                          padding: 18,
                          cursor: 'pointer',
                          borderTop: `3px solid ${card.color}`,
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: 12,
                        }}
                      >
                        <div>
                          <div
                            style={{
                              width: 40,
                              height: 40,
                              borderRadius: 10,
                              background: card.bg,
                              color: card.color,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              marginBottom: 10,
                            }}
                          >
                            <CardIcon size={20} />
                          </div>
                          <h4 style={{ margin: '0 0 6px 0', fontSize: 15, fontWeight: 800, color: '#0f172a' }}>
                            {card.title}
                          </h4>
                          <p style={{ margin: 0, fontSize: 12, color: '#64748b', lineHeight: 1.5 }}>
                            {card.desc}
                          </p>
                        </div>
                        <div style={{ paddingTop: 10, borderTop: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, fontWeight: 700, color: card.color }}>
                          <span>{card.actionLabel || 'Open Report Page'}</span>
                          <ArrowRight size={14} />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          ) : (
            <>
              {/* Discount Approval Notifications Banner (Approved / Rejected / Pending) */}
              {(discountNotifications.length > 0 || myPendingDiscountCount > 0) && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
                  {myPendingDiscountCount > 0 && (
                    <div
                      style={{
                        padding: '10px 14px',
                        borderRadius: 8,
                        background: '#fffbeb',
                        border: '1px solid #fcd34d',
                        color: '#92400e',
                        fontSize: 12,
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <Clock size={15} />
                      <span>
                        You have <strong>{myPendingDiscountCount}</strong> discount approval {myPendingDiscountCount === 1 ? 'request' : 'requests'} pending Admin review (locked until decided).
                      </span>
                    </div>
                  )}
                  {discountNotifications.map(n => {
                    const isApproved = n.status === 'APPROVED'
                    return (
                      <div
                        key={n.id}
                        style={{
                          padding: '10px 14px',
                          borderRadius: 8,
                          background: isApproved ? '#ecfdf5' : '#fef2f2',
                          border: `1px solid ${isApproved ? '#86efac' : '#fca5a5'}`,
                          color: isApproved ? '#065f46' : '#991b1b',
                          fontSize: 12,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          {isApproved ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                          <div>
                            <strong>
                              Discount {isApproved ? 'Approved' : 'Rejected'} — {n.leadName}
                            </strong>
                            {isApproved ? (
                              <span>
                                {' '}
                                • Final Agreed: ₹{Number(n.finalAgreedAmount ?? n.requestedAgreedAmount).toLocaleString('en-IN')} (Discount: ₹{Number(n.finalDiscountAmount ?? n.requestedDiscountAmount).toLocaleString('en-IN')}) — Status updated to {n.targetStatus}.
                              </span>
                            ) : (
                              <span>
                                {' '}
                                • Lead unlocked at previous status.
                              </span>
                            )}
                            {n.adminRemarks && (
                              <div style={{ fontSize: 11, opacity: 0.9, marginTop: 2 }}>
                                Admin Note: {n.adminRemarks}
                              </div>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.markDiscountNotificationRead(n.id)
                            setDiscountNotifications(prev => prev.filter(item => item.id !== n.id))
                          }}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: 'inherit',
                            cursor: 'pointer',
                            padding: 4,
                            flexShrink: 0,
                          }}
                          title="Dismiss notification"
                        >
                          <X size={15} />
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}

              {/* Compact 1-Row Daily Action Strip */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                  gap: 10,
                  marginBottom: 16,
                }}
              >
                <div
                  className="stage-stat-card"
                  onClick={() => setStatusFilter(statusFilter === 'Not Contacted' ? 'All' : 'Not Contacted')}
                  style={{
                    borderLeft: '4px solid #f59e0b',
                    padding: '12px 14px',
                    cursor: 'pointer',
                    background: statusFilter === 'Not Contacted' ? '#fffbeb' : '#fff',
                  }}
                >
                  <div className="stage-stat-title" style={{ display: 'flex', alignItems: 'center', fontSize: 11 }}>
                    <span>New / Pending Calls</span>
                    <InfoHint text="Assigned active leads not yet contacted. Click to filter your queue." size={12} align="left" />
                  </div>
                  <div className="stage-stat-value" style={{ color: '#d97706', fontSize: 22, margin: '4px 0 2px' }}>
                    {pendingCallsCount}
                  </div>
                  <div className="stage-stat-sub" style={{ fontSize: 11 }}>
                    {statusFilter === 'Not Contacted' ? 'Filtered • Click to show all' : 'Click to call now →'}
                  </div>
                </div>

                <div
                  className="stage-stat-card"
                  onClick={() => navigate('/schedule')}
                  style={{
                    borderLeft: '4px solid #0284c7',
                    padding: '12px 14px',
                    cursor: 'pointer',
                  }}
                >
                  <div className="stage-stat-title" style={{ display: 'flex', alignItems: 'center', fontSize: 11 }}>
                    <span>Today&apos;s Follow-ups</span>
                    <InfoHint text="Scheduled callbacks due today (IST). Click to open Contact Schedule." size={12} />
                  </div>
                  <div className="stage-stat-value" style={{ color: '#0284c7', fontSize: 22, margin: '4px 0 2px' }}>
                    {todayFollowupsCount}
                  </div>
                  <div className="stage-stat-sub" style={{ fontSize: 11 }}>Open Contact Schedule →</div>
                </div>

                <div
                  className="stage-stat-card"
                  onClick={() => navigate('/schedule')}
                  style={{
                    borderLeft: `4px solid ${overdueFollowupsCount > 0 ? '#dc2626' : '#94a3b8'}`,
                    padding: '12px 14px',
                    cursor: 'pointer',
                    background: overdueFollowupsCount > 0 ? '#fef2f2' : '#fff',
                  }}
                >
                  <div
                    className="stage-stat-title"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      fontSize: 11,
                      color: overdueFollowupsCount > 0 ? '#991b1b' : undefined,
                    }}
                  >
                    <span>Overdue Follow-ups</span>
                    <InfoHint text="Missed callbacks scheduled before today. Click to clear overdue schedule." size={12} />
                  </div>
                  <div
                    className="stage-stat-value"
                    style={{
                      color: overdueFollowupsCount > 0 ? '#dc2626' : '#64748b',
                      fontSize: 22,
                      margin: '4px 0 2px',
                    }}
                  >
                    {overdueFollowupsCount}
                  </div>
                  <div className="stage-stat-sub" style={{ fontSize: 11, color: overdueFollowupsCount > 0 ? '#b91c1c' : undefined }}>
                    {overdueFollowupsCount > 0 ? 'Action needed →' : 'All caught up'}
                  </div>
                </div>

                <div
                  className="stage-stat-card"
                  onClick={() => setStatusFilter(statusFilter === 'NON-CONNECT' ? 'All' : 'NON-CONNECT')}
                  style={{
                    borderLeft: '4px solid #ea580c',
                    padding: '12px 14px',
                    cursor: 'pointer',
                    background: statusFilter === 'NON-CONNECT' ? '#fff7ed' : '#fff',
                  }}
                >
                  <div className="stage-stat-title" style={{ display: 'flex', alignItems: 'center', fontSize: 11 }}>
                    <span>Non-Connected Retry</span>
                    <InfoHint text="Leads marked NON-CONNECT (ringing/busy/unreachable) awaiting retry." size={12} />
                  </div>
                  <div className="stage-stat-value" style={{ color: '#ea580c', fontSize: 22, margin: '4px 0 2px' }}>
                    {nonConnectCount}
                  </div>
                  <div className="stage-stat-sub" style={{ fontSize: 11 }}>
                    {statusFilter === 'NON-CONNECT' ? 'Filtered • Click to show all' : 'Click to retry →'}
                  </div>
                </div>

                <div
                  className="stage-stat-card"
                  onClick={() => navigate('/reports/business')}
                  style={{
                    borderLeft: '4px solid #059669',
                    padding: '12px 14px',
                    cursor: 'pointer',
                    background: '#f0fdf4',
                  }}
                >
                  <div className="stage-stat-title" style={{ display: 'flex', alignItems: 'center', fontSize: 11, color: '#047857' }}>
                    <span>{isTeamView ? 'Team Monthly Business' : 'My Monthly Business'}</span>
                    <InfoHint text="Current month business count & collected Sales Revenue (Qualified + Converted + Onboarded). Click to open Business Report." size={12} color="#047857" align="right" />
                  </div>
                  <div className="stage-stat-value" style={{ color: '#059669', fontSize: 20, margin: '4px 0 2px' }}>
                    {formatINR(monthlySalesRevenue)}
                  </div>
                  <div className="stage-stat-sub" style={{ fontSize: 11 }}>
                    <strong>{monthlyBusinessCount}</strong> business • Adm: <strong>{formatINR(monthlyAdmissionRevenue)}</strong>
                  </div>
                </div>
              </div>

              {/* Compact Closed Shift Routing Card for Group Managers -> Opens Modal */}
              {isTeamView && (user?.isGroupManager || user?.role === 'manager') && (
                <div
                  onClick={() => setShowShiftsModal(true)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 12,
                    padding: '12px 16px',
                    marginBottom: 18,
                    borderRadius: 10,
                    background: '#ffffff',
                    border: `1px solid ${shiftRoutingEnabled ? '#a7f3d0' : '#e2e8f0'}`,
                    borderLeft: `4px solid ${shiftRoutingEnabled ? '#059669' : '#0284c7'}`,
                    boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <div
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 8,
                        background: shiftRoutingEnabled ? '#ecfdf5' : '#f0f9ff',
                        color: shiftRoutingEnabled ? '#059669' : '#0284c7',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <Clock size={17} />
                    </div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 800, fontSize: 14, color: '#0f172a' }}>
                          Round-Robin Shift Routing &amp; Active Time Sets (IST)
                        </span>
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: 99,
                            background: shiftRoutingEnabled ? '#dcfce7' : '#f1f5f9',
                            color: shiftRoutingEnabled ? '#166534' : '#475569',
                          }}
                        >
                          {shiftRoutingEnabled ? 'Shift: Enabled' : 'Shift: Off (24/7 Round-Robin)'}
                        </span>
                      </div>
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                        Click to configure your team&apos;s shift toggle and custom active Time Sets.
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation()
                      setShowShiftsModal(true)
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '7px 14px',
                      borderRadius: 8,
                      border: 'none',
                      background: '#0284c7',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: 12,
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    <Clock size={13} />
                    <span>Configure Shifts</span>
                  </button>
                </div>
              )}

              {/* Next Contact Schedule (Day + Next Day + Date Selector right inside Queue) */}
              {!isTeamView && (
                <div style={{ marginBottom: 20 }}>
                  <FollowupScheduleView
                    isAdmin={false}
                    currentUser={user}
                    refreshKey={scheduleRefreshKey}
                    collapsible={true}
                    onOpenStep={setActiveStepLead}
                    onOpenProfile={setActiveStudentModal}
                    onQuickDial={lead => quickMarkStatus(lead, lead.status, 'Call Initiated')}
                    showNotify={showNotify}
                  />
                </div>
              )}

              {/* Action Table Header Bar */}
              <div className="pool-action-bar">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0, width: '100%' }}>
                  <Search size={16} color="#94a3b8" style={{ flexShrink: 0 }} />
                  <input
                    type="text"
                    placeholder="Search leads by name, ID, phone or email..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    style={{ border: 'none', outline: 'none', width: '100%', minWidth: 0, fontSize: 13 }}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#94a3b8', display: 'inline-flex', flexShrink: 0 }}
                      title="Clear search"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {['All', 'NEW LEAD', 'Not Contacted', 'Contacted', 'NON-CONNECT', 'NON PROSPECT', 'HOT', 'WARM', 'COLD'].map(st => (
                    <button
                      key={st}
                      onClick={() => setStatusFilter(st)}
                      style={{
                        padding: '5px 12px',
                        borderRadius: 20,
                        fontSize: 12,
                        fontWeight: 600,
                        border: 'none',
                        cursor: 'pointer',
                        background: statusFilter === st ? '#1b2b6b' : '#f1f5f9',
                        color: statusFilter === st ? '#ffffff' : '#475569',
                      }}
                    >
                      {st === 'NON-CONNECT' ? 'Non-Connected' : st === 'Contacted' ? 'Connected' : st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sales Assigned Leads Action Table */}
              <div className="template-card">
                <div className="template-card-header">
                  <h3>My Assigned Leads ({filteredLeads.length})</h3>
                  <span className="header-badge">Direct Contact Queue</span>
                </div>
                <div className="template-card-body" style={{ padding: 0 }}>
                  {loading ? (
                    <div className="data-loader-container">
                      <div className="data-loader-spinner" />
                      <div className="data-loader-text">Loading assigned leads queue...</div>
                      <div className="data-loader-sub">Fetching counselor pipeline from database</div>
                    </div>
                  ) : filteredLeads.length === 0 ? (
                    <div style={{ padding: '40px 20px', textAlign: 'center', color: '#64748b' }}>
                      <p style={{ fontWeight: 600 }}>No leads matching this filter.</p>
                    </div>
                  ) : (
                    <>
                      {/* MOBILE-FIRST CARD QUEUE (Zero horizontal scroll, thumb-friendly 1-tap actions) */}
                      <div className="sales-mobile-cards">
                        {filteredLeads.map(lead => {
                          const cleanPhone = (lead.phone || '').replace(/\D/g, '')
                          const waMsg = encodeURIComponent(
                            `Hello ${lead.fullName}, this is ${user?.name || 'Counselor'} regarding your inquiry for our ${lead.courseProgram || 'Healthcare Management'} program. Are you available for a brief discussion?`
                          )
                          const canEditLead = isLeadAssignedToMe(lead)
                          return (
                            <div key={lead.id} className="sales-lead-card">
                              {/* Card Top Row: Name + Status Pill */}
                              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                                <div style={{ minWidth: 0 }}>
                                  <div
                                    onClick={() => setActiveStudentModal(lead)}
                                    style={{ fontWeight: 800, fontSize: 15, color: '#0f172a', cursor: 'pointer', wordBreak: 'break-word', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}
                                  >
                                    <span>{lead.fullName}</span>
                                    {(!lead.leadStatus || lead.leadStatus === 'NEW LEAD') && (
                                      <span
                                        style={{
                                          fontSize: 10,
                                          fontWeight: 800,
                                          padding: '2px 7px',
                                          borderRadius: 99,
                                          background: '#2563eb',
                                          color: '#fff',
                                          letterSpacing: '0.04em',
                                        }}
                                      >
                                        NEW
                                      </span>
                                    )}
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
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 3 }}>
                                    <a
                                      href={`tel:${lead.phone}`}
                                      style={{ fontSize: 13, color: '#0369a1', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                                    >
                                      <Phone size={12} />
                                      <span>{lead.phone}</span>
                                    </a>
                                    <span style={{ fontSize: 11, color: '#64748b', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                      <Clock size={11} color="#0284c7" />
                                      {formatArrivalTime(lead.createdTime || lead.createdAt)}
                                    </span>
                                  </div>
                                  {lead.email && (
                                    <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2, wordBreak: 'break-all' }}>
                                      {lead.email}
                                    </div>
                                  )}
                                </div>
                                <span
                                  style={{
                                    fontSize: 11,
                                    fontWeight: 700,
                                    padding: '3px 9px',
                                    borderRadius: 12,
                                    background: lead.isCycleEnded ? '#1e293b' : '#f1f5f9',
                                    color: lead.isCycleEnded ? '#ffffff' : '#334155',
                                    border: '1px solid #cbd5e1',
                                    whiteSpace: 'nowrap',
                                    flexShrink: 0,
                                  }}
                                >
                                  {getSalesDisplayStatus(lead)}
                                </span>
                              </div>

                              {/* Course Enquired & Metadata Pills */}
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: 11 }}>
                                <span
                                  style={{
                                    background: '#e0f2fe',
                                    color: '#0369a1',
                                    fontWeight: 700,
                                    padding: '3px 8px',
                                    borderRadius: 6,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 4,
                                  }}
                                >
                                  <GraduationCap size={12} />
                                  <span>
                                    {lead.courseProgram || lead.businessProgramName || 'Not Specified'}
                                    {(lead.courseVariant || lead.businessProgramVariant)
                                      ? ` • ${lead.courseVariant || lead.businessProgramVariant}`
                                      : ''}
                                  </span>
                                </span>
                                {lead.qualification && (
                                  <span style={{ background: '#f1f5f9', color: '#334155', fontWeight: 600, padding: '3px 8px', borderRadius: 6 }}>
                                    {lead.qualification}
                                  </span>
                                )}
                                {lead.preferredLocation && lead.preferredLocation !== 'Not Specified' && (
                                  <span style={{ background: '#f1f5f9', color: '#475569', padding: '3px 8px', borderRadius: 6, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                    <MapPin size={11} />
                                    <span>{lead.preferredLocation}</span>
                                  </span>
                                )}
                              </div>

                              {/* Sub-status & Counters */}
                              <div style={{ fontSize: 12, color: '#475569', background: '#f8fafc', padding: '7px 10px', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                                <div style={{ fontWeight: 600, color: '#1e293b' }}>
                                  {lead.selectedCategoryLabel || lead.subStatus || 'Pending First Call'}
                                </div>
                                <div style={{ fontSize: 11, color: '#64748b', marginTop: 2, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                                  <span>Steps: <strong>{lead.steps?.length || 0}</strong> • Calls: <strong>{lead.callAttempts || 0}</strong></span>
                                  {lead.callbackAt && (
                                    <span style={{ color: '#ea580c', fontWeight: 700 }}>
                                      Callback: {new Date(lead.callbackAt).toLocaleDateString()}
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* 1-Tap Thumb-Friendly Action Buttons */}
                              <div className="sales-lead-card-actions">
                                <a
                                  href={`tel:${lead.phone}`}
                                  onClick={() => quickMarkStatus(lead, lead.status, 'Call Initiated')}
                                  className="sales-lead-card-btn"
                                  style={{ background: '#0284c7', color: '#ffffff' }}
                                >
                                  <PhoneCall size={15} />
                                  <span>Call Now</span>
                                </a>
                                <a
                                  href={`https://wa.me/${cleanPhone}?text=${waMsg}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="sales-lead-card-btn"
                                  style={{ background: '#25D366', color: '#ffffff' }}
                                >
                                  <MessageCircle size={15} />
                                  <span>WhatsApp</span>
                                </a>
                                {canEditLead ? (
                                  <>
                                    <button
                                      type="button"
                                      className="sales-lead-card-btn"
                                      onClick={() => setActiveStepLead(lead)}
                                      style={{ background: '#1b2b6b', color: '#ffffff' }}
                                    >
                                      <Plus size={15} />
                                      <span>Log Step</span>
                                    </button>
                                    <button
                                      type="button"
                                      className="sales-lead-card-btn"
                                      onClick={() => setActiveStudentModal(lead)}
                                      style={{ background: '#f1f5f9', color: '#1e293b', border: '1px solid #cbd5e1' }}
                                    >
                                      <User size={15} />
                                      <span>Profile</span>
                                    </button>
                                  </>
                                ) : (
                                  <div style={{ gridColumn: '1 / -1', textAlign: 'center', fontSize: 11, color: '#64748b', padding: '4px 0' }}>
                                    Assigned to {lead.assignedTo?.repName || 'Other'} (Read-Only)
                                  </div>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>

                      {/* DESKTOP TABLE VIEW */}
                      <div className="leads-table-container sales-desktop-table">
                        <table className="leads-table">
                          <thead>
                            <tr>
                              <th>Candidate / Phone</th>
                              <th>Course Enquired</th>
                              <th>Qualification & Destination</th>
                              <th>Status</th>
                              <th>Attempts & Sub-status</th>
                              <th>Direct Connect</th>
                              <th>Log Interaction</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredLeads.map(lead => {
                              const cleanPhone = (lead.phone || '').replace(/\D/g, '')
                              const waMsg = encodeURIComponent(
                                `Hello ${lead.fullName}, this is ${user?.name || 'Counselor'} regarding your inquiry for our Healthcare Management program. Are you available for a brief discussion?`
                              )
                              return (
                                <tr key={lead.id}>
                                  <td>
                                    <div
                                      style={{ fontWeight: 700, color: '#1e293b', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}
                                      onClick={() => setActiveStudentModal(lead)}
                                      title="Click to view & edit student profile"
                                    >
                                      <span>{lead.fullName}</span>
                                      {(!lead.leadStatus || lead.leadStatus === 'NEW LEAD') && (
                                        <span
                                          style={{
                                            fontSize: 10,
                                            fontWeight: 800,
                                            padding: '1px 7px',
                                            borderRadius: 99,
                                            background: '#2563eb',
                                            color: '#fff',
                                            letterSpacing: '0.04em',
                                          }}
                                        >
                                          NEW
                                        </span>
                                      )}
                                      {lead.formTag && (
                                        <span
                                          style={{
                                            fontSize: 10,
                                            fontWeight: 700,
                                            padding: '1px 7px',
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
                                    <div style={{ fontSize: 12, color: '#0369a1', fontWeight: 600 }}>
                                      <a href={`tel:${lead.phone}`} style={{ color: 'inherit', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                        <Phone size={12} />
                                        <span>{lead.phone}</span>
                                      </a>
                                    </div>
                                    <div style={{ fontSize: 11, color: '#94a3b8' }}>{lead.email}</div>
                                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10, color: '#64748b', marginTop: 3 }}>
                                      <Clock size={11} color="#0284c7" />
                                      <span>{formatArrivalTime(lead.createdTime || lead.createdAt)}</span>
                                    </div>
                                  </td>
                                  <td>
                                    <div style={{ fontSize: 12, fontWeight: 600, color: '#0369a1' }}>
                                      {lead.courseProgram || lead.businessProgramName || 'Not Specified'}
                                    </div>
                                    {(lead.courseVariant || lead.businessProgramVariant) && (
                                      <div style={{ fontSize: 11, color: '#64748b' }}>
                                        {lead.courseVariant || lead.businessProgramVariant}
                                      </div>
                                    )}
                                  </td>
                                  <td>
                                    <div style={{ fontSize: 12, fontWeight: 500 }}>{lead.qualification}</div>
                                    <div style={{ fontSize: 11, color: '#64748b', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                      <MapPin size={11} color="#64748b" />
                                      <span>{lead.preferredLocation}</span>
                                    </div>
                                    <div style={{ fontSize: 11, color: '#94a3b8' }}>{lead.learningMode}</div>
                                  </td>
                                  <td>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                                      <span
                                        style={{
                                          fontSize: 11,
                                          fontWeight: 700,
                                          padding: '2px 8px',
                                          borderRadius: 12,
                                          background: lead.isCycleEnded ? '#1e293b' : '#f1f5f9',
                                          color: lead.isCycleEnded ? '#ffffff' : '#334155',
                                          border: '1px solid #cbd5e1',
                                          whiteSpace: 'nowrap',
                                        }}
                                      >
                                        {getSalesDisplayStatus(lead)}
                                      </span>
                                      {lead.isCycleEnded && (
                                        <span style={{ fontSize: 10, color: '#475569', fontWeight: 700 }}>
                                          Closed
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td>
                                    <div style={{ fontSize: 12, fontWeight: 600, color: '#334155' }}>
                                      {lead.selectedCategoryLabel || lead.subStatus}
                                    </div>
                                    <div style={{ fontSize: 11, color: '#64748b' }}>
                                      Steps: {lead.steps?.length || 0} • Calls: {lead.callAttempts || 0}
                                      {lead.callbackAt && (
                                        <span style={{ color: '#ea580c', fontWeight: 600, display: 'block' }}>
                                          Callback: {new Date(lead.callbackAt).toLocaleDateString()}
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td>
                                    <div style={{ display: 'flex', gap: 6 }}>
                                      {/* WhatsApp */}
                                      <a
                                        href={`https://wa.me/${cleanPhone}?text=${waMsg}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: 4,
                                          padding: '5px 8px',
                                          background: '#25D366',
                                          color: '#fff',
                                          borderRadius: 4,
                                          fontSize: 11,
                                          fontWeight: 600,
                                          textDecoration: 'none',
                                        }}
                                        title="Send WhatsApp message"
                                      >
                                        <MessageCircle size={13} />
                                        <span>WhatsApp</span>
                                      </a>

                                      {/* Direct Call */}
                                      <a
                                        href={`tel:${lead.phone}`}
                                        onClick={() => quickMarkStatus(lead, lead.status, 'Call Initiated')}
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: 4,
                                          padding: '5px 8px',
                                          background: '#0284c7',
                                          color: '#fff',
                                          borderRadius: 4,
                                          fontSize: 11,
                                          fontWeight: 600,
                                          textDecoration: 'none',
                                        }}
                                        title="Dial Phone"
                                      >
                                        <PhoneCall size={13} />
                                        <span>Dial</span>
                                      </a>
                                    </div>
                                  </td>
                                  <td>
                                    {isLeadAssignedToMe(lead) ? (
                                      <div style={{ display: 'flex', gap: 6 }}>
                                        <button
                                          type="button"
                                          className="btn-pulse-secondary"
                                          style={{ fontSize: 11, padding: '5px 8px' }}
                                          onClick={() => setActiveStudentModal(lead)}
                                          title="View & Edit Student Profile"
                                        >
                                          Profile
                                        </button>
                                        <button
                                          type="button"
                                          className="btn-pulse"
                                          style={{ fontSize: 11, padding: '5px 10px' }}
                                          onClick={() => setActiveStepLead(lead)}
                                          title="Add step, update category/status, or view timeline"
                                        >
                                          + Step
                                        </button>
                                      </div>
                                    ) : (
                                      <span style={{ fontSize: 11, color: '#94a3b8', fontWeight: 600 }}>
                                        Assigned to {lead.assignedTo?.repName || 'Other'} (Read-Only)
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                  {totalLeadsCount > 0 && (
                    <div className="pagination-container">
                      <div>
                        Showing{' '}
                        <strong>
                          {(page - 1) * pageSize + 1} - {Math.min(page * pageSize, totalLeadsCount)}
                        </strong>{' '}
                        of <strong>{totalLeadsCount}</strong> leads (Page {page} of {totalPages})
                      </div>
                      <div className="pagination-controls">
                        <button
                          type="button"
                          className="btn-pagination"
                          disabled={page <= 1 || loading}
                          onClick={() => setPage(p => Math.max(1, p - 1))}
                        >
                          Previous
                        </button>
                        <button
                          type="button"
                          className="btn-pagination"
                          disabled={page >= totalPages || loading}
                          onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </main>

      {/* Mobile Sticky Bottom Navigation for Sales Counselors */}
      <nav className="sales-mobile-bottom-nav" aria-label="Mobile navigation">
        <button
          type="button"
          className={`sales-bottom-nav-btn ${!isTeamView && !isReportsView && !isScheduleView ? 'active' : ''}`}
          onClick={() => navigate('/queue')}
        >
          <LayoutDashboard size={18} />
          <span>Queue</span>
        </button>
        <button
          type="button"
          className={`sales-bottom-nav-btn ${isScheduleView ? 'active' : ''}`}
          onClick={() => navigate('/schedule')}
        >
          <Calendar size={18} />
          <span>Schedule</span>
        </button>
        <button
          type="button"
          className={`sales-bottom-nav-btn ${isReportsView ? 'active' : ''}`}
          onClick={() => navigate('/reports')}
        >
          <BarChart3 size={18} />
          <span>Reports</span>
        </button>
        {user?.isGroupManager && (
          <button
            type="button"
            className={`sales-bottom-nav-btn ${isTeamView ? 'active' : ''}`}
            onClick={() => navigate('/team')}
          >
            <Users size={18} />
            <span>Team</span>
          </button>
        )}
        <button
          type="button"
          className="sales-bottom-nav-btn"
          onClick={() => setMobileMenuOpen(true)}
        >
          <Menu size={18} />
          <span>Menu</span>
        </button>
      </nav>

      {/* ========================================================
          MODAL: LOG CALL & INTERACTION OUTCOME
          ======================================================== */}
      {callModalLead && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <PhoneCall size={18} />
                <h3 style={{ margin: 0, fontSize: 16 }}>Log Call: {callModalLead.fullName}</h3>
              </div>
              <button
                onClick={() => setCallModalLead(null)}
                style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={submitCallLog}>
              <div className="modal-body">
                {/* Candidate Summary */}
                <div style={{ display: 'flex', justifyContent: 'space-between', background: '#f8fafc', padding: 12, borderRadius: 6, marginBottom: 14 }}>
                  <div>
                    <div style={{ fontSize: 11, color: '#64748b' }}>PHONE</div>
                    <div style={{ fontWeight: 700 }}>{callModalLead.phone}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: '#64748b' }}>QUALIFICATION</div>
                    <div style={{ fontWeight: 600 }}>{callModalLead.qualification}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: '#64748b' }}>LOCATION</div>
                    <div style={{ fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <MapPin size={12} color="#64748b" />
                      <span>{callModalLead.preferredLocation}</span>
                    </div>
                  </div>
                </div>

                {/* Primary Status Toggle */}
                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 6 }}>
                    CALL OUTCOME
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <button
                      type="button"
                      onClick={() => {
                        setCallStatus('Contacted')
                        setCallSubStatus('Interested - Sent Brochure')
                      }}
                      style={{
                        padding: '10px',
                        borderRadius: 6,
                        border: callStatus === 'Contacted' ? '2px solid #10b981' : '1px solid #cbd5e1',
                        background: callStatus === 'Contacted' ? '#ecfdf5' : '#ffffff',
                        color: callStatus === 'Contacted' ? '#065f46' : '#475569',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                      }}
                    >
                      <CheckCircle size={14} />
                      <span>Contacted (Connected)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCallStatus('Not Contacted')
                        setCallSubStatus('Ringing / No Answer')
                      }}
                      style={{
                        padding: '10px',
                        borderRadius: 6,
                        border: callStatus === 'Not Contacted' ? '2px solid #f59e0b' : '1px solid #cbd5e1',
                        background: callStatus === 'Not Contacted' ? '#fffbeb' : '#ffffff',
                        color: callStatus === 'Not Contacted' ? '#92400e' : '#475569',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                      }}
                    >
                      <XCircle size={14} />
                      <span>Not Contacted</span>
                    </button>
                  </div>
                </div>

                {/* Sub-status Selection */}
                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 6 }}>
                    SUB-STAGE / REASON
                  </label>
                  <select
                    value={callSubStatus}
                    onChange={e => setCallSubStatus(e.target.value)}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                  >
                    {callStatus === 'Contacted' ? (
                      <>
                        <option value="Interested - Sent Brochure">Interested - Sent Brochure</option>
                        <option value="Counseling Call Scheduled">Counseling Call Scheduled</option>
                        <option value="Follow-Up Required">Follow-Up Required</option>
                        <option value="Enrolled / Fee Paid">Enrolled / Fee Paid</option>
                        <option value="Not Interested / Other Career">Not Interested / Other Career</option>
                      </>
                    ) : (
                      <>
                        <option value="Ringing / No Answer">Ringing / No Answer</option>
                        <option value="Busy / Line In Use">Busy / Line In Use</option>
                        <option value="Switched Off / Out of Reach">Switched Off / Out of Reach</option>
                        <option value="Invalid / Wrong Number">Invalid / Wrong Number</option>
                        <option value="Callback Scheduled">Callback Scheduled (Pick Time Below)</option>
                      </>
                    )}
                  </select>
                </div>

                {/* Optional Callback DateTime */}
                {callSubStatus === 'Callback Scheduled' && (
                  <div style={{ marginBottom: 14 }}>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 6 }}>
                      SCHEDULE CALLBACK DATE & TIME
                    </label>
                    <input
                      type="datetime-local"
                      value={callbackDateTime}
                      onChange={e => setCallbackDateTime(e.target.value)}
                      style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                    />
                  </div>
                )}

                {/* Notes Input */}
                <div style={{ marginBottom: 10 }}>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 6 }}>
                    CONVERSATION NOTES
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Enter key points from candidate discussion..."
                    value={callNote}
                    onChange={e => setCallNote(e.target.value)}
                    style={{ width: '100%', padding: 10, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13, outline: 'none' }}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-pulse-secondary"
                  onClick={() => setCallModalLead(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-pulse">
                  Save & Log Call Attempt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lead Step Progression & Timeline Modal (Assigned Leads Only — No Hot/Warm/Cold exposed) */}
      {activeStepLead && (
        <LeadStepModal
          lead={activeStepLead}
          currentUser={user}
          crmMeta={crmMeta}
          onClose={() => setActiveStepLead(null)}
          onUpdated={() => {
            setActiveStepLead(null)
            loadData()
            setScheduleRefreshKey(k => k + 1)
          }}
          showNotify={showNotify}
        />
      )}

      {/* Student Profile Modal (Editable & Starts Open) */}
      {activeStudentModal && (
        <StudentProfileModal
          lead={activeStudentModal}
          currentUser={user}
          onClose={() => setActiveStudentModal(null)}
          onUpdated={updatedLead => {
            setActiveStudentModal(updatedLead)
            loadData()
            setScheduleRefreshKey(k => k + 1)
          }}
          showNotify={showNotify}
        />
      )}

      {/* Manual Lead Creation Modal (Sales Reps & Managers) */}
      {showManualLeadModal && (
        <ManualLeadModal
          isOpen={showManualLeadModal}
          onClose={() => setShowManualLeadModal(false)}
          counselors={teamCounselors}
          currentUser={user}
          showNotify={showNotify}
          onSuccess={() => {
            loadData()
            setScheduleRefreshKey(k => k + 1)
          }}
        />
      )}

      {/* Group Manager Shift Routing & Active Time Sets Modal (Closed by default; opens from card below SLA) */}
      {(user?.isGroupManager || user?.role === 'manager') && (
        <TeamShiftsPanel
          isOpen={showShiftsModal}
          onClose={() => setShowShiftsModal(false)}
          onStatusChange={val => setShiftRoutingEnabled(Boolean(val))}
          showToast={(msg, type) => showNotify(type || 'success', msg)}
        />
      )}
    </div>
  )
}
