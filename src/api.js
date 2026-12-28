// API Service Handler for Backend Communication (Pure Real Backend - No Mocks)
const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://lm-be-yx0a.onrender.com/api'
// const BASE_URL = 'http://localhost:5000/api'

// Helper for HTTP requests with automatic token attachment
async function request(endpoint, options = {}) {
  const token = localStorage.getItem('leadpulse_token')
  const isFormData = options.body instanceof FormData

  const headers = {
    ...(!isFormData ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  }

  const res = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers,
  })

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}))
    const isSessionInvalid =
      !endpoint.startsWith('/auth/login') &&
      (res.status === 401 || (res.status === 403 && errData.code === 'ACCOUNT_DISABLED'))
    if (isSessionInvalid) {
      localStorage.removeItem('leadpulse_token')
      localStorage.removeItem('leadpulse_user')
      if (!endpoint.startsWith('/auth/me') && window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }
    throw new Error(errData.message || `Request failed with status ${res.status}`)
  }

  return await res.json()
}

// Exported Backend API Handlers (Pure Live MongoDB Database Connection)
export const api = {
  // Auth API Handlers
  login: async (email, password, role) => {
    return await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, role }),
    })
  },

  getMe: async () => {
    return await request('/auth/me', {
      method: 'GET',
    })
  },

  getMyProfile: async () => {
    return await request('/auth/profile', {
      method: 'GET',
    })
  },

  updateMyProfile: async payload => {
    return await request('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  testMyTelegram: async payload => {
    return await request('/auth/profile/telegram-test', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  getMyTelegramConnectLink: async () => {
    return await request('/auth/telegram/connect-link', {
      method: 'GET',
    })
  },

  checkMyTelegramLinkStatus: async () => {
    return await request('/auth/telegram/status', {
      method: 'GET',
    })
  },

  // Leads API Handlers (Supports backend pagination by 30)
  getLeads: async (params = {}) => {
    const query = new URLSearchParams()
    if (params.role) query.append('role', params.role)
    if (params.repId) query.append('repId', params.repId)
    if (params.poolOnly) query.append('poolOnly', 'true')
    if (params.status && params.status !== 'All') query.append('status', params.status)
    if (params.leadStatus && params.leadStatus !== 'All') query.append('leadStatus', params.leadStatus)
    if (params.qualification && params.qualification !== 'All') query.append('qualification', params.qualification)
    if (params.search) query.append('search', params.search)
    if (params.period) query.append('period', params.period)
    if (params.fromDate) query.append('fromDate', params.fromDate)
    if (params.toDate) query.append('toDate', params.toDate)
    if (params.page !== undefined) query.append('page', params.page)
    if (params.limit !== undefined) query.append('limit', params.limit)

    const qs = query.toString()
    return await request(`/leads${qs ? `?${qs}` : ''}`, {
      method: 'GET',
    })
  },

  getLeadById: async id => {
    return await request(`/leads/${id}`, { method: 'GET' })
  },

  getSalesReps: async () => {
    return await request('/leads/reps', {
      method: 'GET',
    })
  },

  getFollowupSchedule: async (params = {}) => {
    const query = new URLSearchParams()
    if (params.date) query.append('date', params.date)
    query.append('tzOffset', String(new Date().getTimezoneOffset()))
    if (params.repId && params.repId !== 'All') query.append('repId', params.repId)
    if (params.search && params.search.trim()) query.append('search', params.search.trim())
    const qs = query.toString()
    return await request(`/leads/schedule${qs ? `?${qs}` : ''}`, {
      method: 'GET',
    })
  },

  createLead: async leadData => {
    return await request('/leads', {
      method: 'POST',
      body: JSON.stringify(leadData),
    })
  },

  uploadLeadsFile: async file => {
    const formData = new FormData()
    formData.append('file', file)
    return await request('/leads/upload', {
      method: 'POST',
      body: formData,
    })
  },

  pasteLeadsText: async text => {
    return await request('/leads/paste', {
      method: 'POST',
      body: JSON.stringify({ text }),
    })
  },

  assignLeads: async (leadIds, repId, options = {}) => {
    return await request('/leads/assign', {
      method: 'POST',
      body: JSON.stringify({ leadIds, repId, ...options }),
    })
  },

  autoAssignLeads: async (leadIds = [], mode = 'round-robin', options = {}) => {
    return await request('/leads/auto-assign', {
      method: 'POST',
      body: JSON.stringify({ leadIds, mode, ...options }),
    })
  },

  unassignLeads: async leadIds => {
    return await request('/leads/unassign', {
      method: 'POST',
      body: JSON.stringify({ leadIds }),
    })
  },

  updateLeadStatus: async (leadId, updatePayload) => {
    return await request(`/leads/${leadId}/status`, {
      method: 'PATCH',
      body: JSON.stringify(updatePayload),
    })
  },

  updateLeadProfile: async (leadId, profilePayload) => {
    return await request(`/leads/${leadId}/profile`, {
      method: 'PUT',
      body: JSON.stringify(profilePayload),
    })
  },

  deleteLead: async (leadId) => {
    return await request(`/leads/${leadId}`, {
      method: 'DELETE',
    })
  },

  bulkDeleteLeads: async ({ leadIds = [], metaLeadIds = [], applyToAll = false, scope, filters } = {}) => {
    return await request('/leads/bulk-delete', {
      method: 'POST',
      body: JSON.stringify({ leadIds, metaLeadIds, applyToAll, scope, filters }),
    })
  },

  // Database Reset / Clean Leads Handlers
  resetLeadDatabase: async (mode = 'clean') => {
    return await request('/leads/reset-db', {
      method: 'POST',
      body: JSON.stringify({ mode }),
    })
  },

  // Analytics & Dashboard Stats Handlers
  getStats: async (params = {}) => {
    const query = new URLSearchParams()
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') query.append(k, v)
    })
    const qs = query.toString()
    return await request(`/stats${qs ? `?${qs}` : ''}`, {
      method: 'GET',
    })
  },

  getMyActionSummary: async (scope = 'self') => {
    return await request(`/stats/my-action-summary?scope=${encodeURIComponent(scope)}`, {
      method: 'GET',
    })
  },

  getRoleDashboardOverview: async (scope = '', params = {}) => {
    const query = new URLSearchParams()
    if (scope) query.append('scope', scope)
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') query.append(k, v)
    })
    const qs = query.toString()
    return await request(`/stats/role-overview${qs ? `?${qs}` : ''}`, {
      method: 'GET',
    })
  },

  // Meta Graph API Integration & Lead Forms
  getMetaConfig: async () => {
    return await request('/meta/config', {
      method: 'GET',
    })
  },

  saveMetaConfig: async payload => {
    return await request('/meta/config', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  fetchPageForms: async (payload = {}) => {
    return await request('/meta/fetch-forms', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  saveSelectedForms: async forms => {
    return await request('/meta/save-forms', {
      method: 'POST',
      body: JSON.stringify({ forms }),
    })
  },

  syncMetaLeads: async (payload = {}) => {
    return await request('/meta/sync', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  testTelegramAlert: async payload => {
    return await request('/meta/test-telegram', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  testWebhookAlert: async payload => {
    return await request('/meta/test-webhook', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  previewFormLeads: async formId => {
    return await request('/meta/preview-form-leads', {
      method: 'POST',
      body: JSON.stringify({ formId }),
    })
  },

  importSelectedLeads: async leads => {
    return await request('/meta/import-selected-leads', {
      method: 'POST',
      body: JSON.stringify({ leads }),
    })
  },

  // User Management Handlers (Sales Advisors & Admins — Disable-Only, Zero Deletion)
  getUsers: async (params = {}) => {
    const query = new URLSearchParams()
    if (params.page !== undefined) query.append('page', params.page)
    if (params.limit !== undefined) query.append('limit', params.limit)
    if (params.status && params.status !== 'all') query.append('status', params.status)
    if (params.role && params.role !== 'all') query.append('role', params.role)
    if (params.search && params.search.trim()) query.append('search', params.search.trim())
    const qs = query.toString()
    return await request(`/users${qs ? `?${qs}` : ''}`, {
      method: 'GET',
    })
  },

  getUserHistory: async (id, params = {}) => {
    const query = new URLSearchParams()
    if (params.page !== undefined) query.append('page', params.page)
    if (params.limit !== undefined) query.append('limit', params.limit)
    if (params.search && params.search.trim()) query.append('search', params.search.trim())
    const qs = query.toString()
    return await request(`/users/${id}/history${qs ? `?${qs}` : ''}`, {
      method: 'GET',
    })
  },

  createUser: async userData => {
    return await request('/users', {
      method: 'POST',
      body: JSON.stringify(userData),
    })
  },

  updateUser: async (id, userData) => {
    return await request(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(userData),
    })
  },

  disableOrEnableUser: async (id, payload = { active: false, handoverMode: 'keep' }) => {
    return await request(`/users/${id}/disable`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })
  },

  // Counselor Groups & Hierarchy Handlers
  getGroups: async () => {
    return await request('/groups', {
      method: 'GET',
    })
  },

  createGroup: async groupData => {
    return await request('/groups', {
      method: 'POST',
      body: JSON.stringify(groupData),
    })
  },

  updateGroup: async (id, groupData) => {
    return await request(`/groups/${id}`, {
      method: 'PUT',
      body: JSON.stringify(groupData),
    })
  },

  deleteGroup: async id => {
    return await request(`/groups/${id}`, {
      method: 'DELETE',
    })
  },

  // Lead Lifecycle Steps, Receipts & Recyclable Lost Handlers
  addLeadStep: async (leadId, payload) => {
    return await request(`/leads/${leadId}/steps`, {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  addLeadPaymentReceipt: async (leadId, payload) => {
    return await request(`/leads/${leadId}/receipts`, {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  recycleLead: async (leadId, payload = {}) => {
    return await request(`/leads/${leadId}/recycle`, {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  bulkRecycleLeads: async payload => {
    return await request('/leads/bulk-recycle', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  // CRM Lifecycle Meta, Settings & Program Master
  getCrmMeta: async () => {
    return await request('/crm/meta', { method: 'GET' })
  },

  getCrmSettings: async () => {
    return await request('/crm/settings', { method: 'GET' })
  },

  updateCrmSettings: async payload => {
    return await request('/crm/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  testCrmTelegram: async payload => {
    return await request('/crm/telegram/test', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  getTelegramChats: async () => {
    return await request('/crm/telegram/chats', { method: 'GET' })
  },

  updateUserTelegram: async (id, payload) => {
    return await request(`/users/${id}/telegram`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })
  },

  testUserTelegram: async (id, payload = {}) => {
    return await request(`/users/${id}/telegram/test`, {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  getUserTelegramConnectLink: async id => {
    return await request(`/users/${id}/telegram/connect-link`, {
      method: 'POST',
    })
  },

  getCoursePrograms: async () => {
    return await request('/crm/programs', { method: 'GET' })
  },

  createCourseProgram: async payload => {
    return await request('/crm/programs', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  updateCourseProgram: async (id, payload) => {
    return await request(`/crm/programs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  deleteCourseProgram: async id => {
    return await request(`/crm/programs/${id}`, {
      method: 'DELETE',
    })
  },

  // Admin-Only Advanced Reports (Hot/Warm/Cold, Lifecycle, Lost Cycles, Finance, Counselor Matrix)
  getAdvancedReports: async (params = {}) => {
    const query = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'All') {
        query.append(k, v)
      }
    })
    const qs = query.toString()
    return await request(`/stats/advanced${qs ? `?${qs}` : ''}`, { method: 'GET' })
  },

  // FRD Section 7 Reports (Business Report 7.1, Lead Conversion 7.2, Admin-Only Lead Status 7.3)
  getFrdReports: async (params = {}) => {
    const query = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'All') {
        query.append(k, v)
      }
    })
    const qs = query.toString()
    return await request(`/stats/frd-reports${qs ? `?${qs}` : ''}`, { method: 'GET' })
  },

  // Discount Report (Admin: org-wide; Group Manager: group-scoped)
  getDiscountReport: async (params = {}) => {
    const query = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'All') {
        query.append(k, v)
      }
    })
    const qs = query.toString()
    return await request(`/stats/discounts${qs ? `?${qs}` : ''}`, { method: 'GET' })
  },

  // Round-Robin -> First Contact Response SLA Report (Admin & Group Manager)
  getResponseSlaReport: async (params = {}) => {
    const query = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'All') {
        query.append(k, v)
      }
    })
    const qs = query.toString()
    return await request(`/stats/response-sla${qs ? `?${qs}` : ''}`, { method: 'GET' })
  },

  // Discount Approval Workflow (Admin Approvals & Sales Rep Notifications)
  getDiscountApprovals: async (params = {}) => {
    const query = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') query.append(k, v)
    })
    const qs = query.toString()
    return await request(`/discounts/approvals${qs ? `?${qs}` : ''}`, { method: 'GET' })
  },

  getPendingDiscountCount: async () => {
    return await request('/discounts/approvals/pending-count', { method: 'GET' })
  },

  approveDiscountRequest: async (id, payload = {}) => {
    return await request(`/discounts/approvals/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  rejectDiscountRequest: async (id, payload = {}) => {
    return await request(`/discounts/approvals/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  getMyDiscountNotifications: async () => {
    return await request('/discounts/my-notifications', { method: 'GET' })
  },

  markDiscountNotificationRead: async id => {
    return await request(`/discounts/my-notifications/${id}/read`, { method: 'PATCH' })
  },

  // Fetch assigned Class Teacher(s) for an LMS student via fa-backend proxy
  getStudentClassTeacher: async (params = {}) => {
    const query = new URLSearchParams()
    if (params.lmsUserId) query.append('lmsUserId', params.lmsUserId)
    if (params.phone) query.append('phone', params.phone)
    if (params.email) query.append('email', params.email)
    const qs = query.toString()
    return await request(`/students/class-teacher${qs ? `?${qs}` : ''}`, { method: 'GET' })
  },

  // Counselor Pause / Resume
  pauseUser: async (id, payload) => {
    return await request(`/users/${id}/pause`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })
  },

  // Student & LMS Integration API Handlers
  searchLmsStudents: async (params = {}) => {
    const query = new URLSearchParams()
    if (params.query) query.append('query', params.query)
    if (params.type) query.append('type', params.type)
    if (params.limit) query.append('limit', params.limit)
    const qs = query.toString()
    return await request(`/students/lms-search${qs ? `?${qs}` : ''}`, { method: 'GET' })
  },

  getStudents: async (params = {}) => {
    const query = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') query.append(k, v)
    })
    const qs = query.toString()
    return await request(`/students${qs ? `?${qs}` : ''}`, { method: 'GET' })
  },

  createStudent: async payload => {
    return await request('/students', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  // Referral System API Handlers
  getReferrals: async (params = {}) => {
    const query = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'All') {
        query.append(k, v)
      }
    })
    const qs = query.toString()
    return await request(`/referrals${qs ? `?${qs}` : ''}`, { method: 'GET' })
  },

  getReferralStats: async (params = {}) => {
    const query = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'All') {
        query.append(k, v)
      }
    })
    const qs = query.toString()
    return await request(`/referrals/stats${qs ? `?${qs}` : ''}`, { method: 'GET' })
  },

  // Public Form Links Manager (Admin & Group Manager) + Public Submission
  getPublicFormLinks: async () => {
    return await request('/public-forms', { method: 'GET' })
  },

  createPublicFormLink: async payload => {
    return await request('/public-forms', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  updatePublicFormLink: async (id, payload) => {
    return await request(`/public-forms/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })
  },

  deletePublicFormLink: async id => {
    return await request(`/public-forms/${id}`, { method: 'DELETE' })
  },

  getPublicFormLinkLeads: async id => {
    return await request(`/public-forms/${id}/leads`, { method: 'GET' })
  },

  assignPublicFormLeads: async (id, payload) => {
    return await request(`/public-forms/${id}/assign-leads`, {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  getPublicFormBySlug: async slug => {
    const res = await fetch(`${BASE_URL}/public-forms/public/${encodeURIComponent(slug)}`)
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.message || 'Form not found')
    return data
  },

  submitPublicForm: async (slug, payload) => {
    const res = await fetch(`${BASE_URL}/public-forms/public/${encodeURIComponent(slug)}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      const err = new Error(data.message || 'Submission failed')
      err.code = data.code
      throw err
    }
    return data
  },

  // College Bulk Excel Upload + Template Download
  downloadCollegeTemplate: async () => {
    const token = localStorage.getItem('leadpulse_token')
    const res = await fetch(`${BASE_URL}/leads/college-template`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
    if (!res.ok) throw new Error('Failed to download template')
    const blob = await res.blob()
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'Futureace-College-Leads-Template.xlsx'
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.URL.revokeObjectURL(url)
  },

  uploadCollegeLeadsExcel: async (file, { leadSource = 'College', autoAssign = true } = {}) => {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('leadSource', leadSource)
    formData.append('autoAssign', String(autoAssign))
    const token = localStorage.getItem('leadpulse_token')
    const res = await fetch(`${BASE_URL}/leads/upload-college`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.message || 'Excel upload failed')
    return data
  },

  // Per-Sales-Rep Shift & Active Time Sets Schedule (Admin & Group Manager)
  getTeamShifts: async () => {
    return await request('/users/team-shifts', { method: 'GET' })
  },

  updateShiftRoutingEnabled: async shiftRoutingEnabled => {
    return await request('/users/shift-routing', {
      method: 'PATCH',
      body: JSON.stringify({ shiftRoutingEnabled: Boolean(shiftRoutingEnabled) }),
    })
  },

  updateUserShiftSchedule: async (id, shiftSchedule) => {
    return await request(`/users/${id}/shift`, {
      method: 'PATCH',
      body: JSON.stringify(shiftSchedule),
    })
  },

  // Upgraded Demographics Report (Time + Source Filter + On-Demand Paginated Drilldown)
  getDemographicsReport: async (params = {}) => {
    const query = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') query.append(k, v)
    })
    const qs = query.toString()
    return await request(`/stats/demographics${qs ? `?${qs}` : ''}`, { method: 'GET' })
  },

  getDemographicsLeads: async (params = {}) => {
    const query = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') query.append(k, v)
    })
    const qs = query.toString()
    return await request(`/stats/demographics/leads${qs ? `?${qs}` : ''}`, { method: 'GET' })
  },

  // Overtime & Shift Hours Report (Admin & Group Manager)
  getOvertimeReport: async (params = {}) => {
    const query = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') query.append(k, v)
    })
    const qs = query.toString()
    return await request(`/stats/overtime-report${qs ? `?${qs}` : ''}`, { method: 'GET' })
  },

  // Sales Advisor Admission Revenue Report (Converted + Onboarded)
  getAdmissionRevenueReport: async (params = {}) => {
    const query = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') query.append(k, v)
    })
    const qs = query.toString()
    return await request(`/stats/admission-revenue${qs ? `?${qs}` : ''}`, { method: 'GET' })
  },

  // Monthly Receipt-Based Incentive & Commission Report
  getIncentiveReport: async (params = {}) => {
    const query = new URLSearchParams()
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') query.append(k, v)
    })
    const qs = query.toString()
    return await request(`/stats/incentives${qs ? `?${qs}` : ''}`, { method: 'GET' })
  },

  // Reusable Report Lead Drill-Down Modal list
  getReportLeads: async (params = {}) => {
    const query = new URLSearchParams()
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') query.append(k, v)
    })
    const qs = query.toString()
    return await request(`/stats/report-leads${qs ? `?${qs}` : ''}`, { method: 'GET' })
  },

  // Lead Management (Duplication Management + Force Status Change + Admin Approval Queue)
  getDuplicateLeads: async (params = {}) => {
    const query = new URLSearchParams()
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') query.append(k, v)
    })
    const qs = query.toString()
    return await request(`/lead-management/duplicates${qs ? `?${qs}` : ''}`, { method: 'GET' })
  },

  searchLeadsForManagement: async (q = '', limit = 30) => {
    const query = new URLSearchParams()
    if (q) query.append('q', q)
    if (limit) query.append('limit', String(limit))
    return await request(`/lead-management/search?${query.toString()}`, { method: 'GET' })
  },

  submitDuplicateAction: async payload => {
    return await request('/lead-management/duplicate-action', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  submitForceStatusChange: async payload => {
    return await request('/lead-management/status-change', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  getLeadManagementRequests: async (params = {}) => {
    const query = new URLSearchParams()
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'All') query.append(k, v)
    })
    const qs = query.toString()
    return await request(`/lead-management/requests${qs ? `?${qs}` : ''}`, { method: 'GET' })
  },

  getPendingLeadManagementCount: async () => {
    return await request('/lead-management/requests/pending-count', { method: 'GET' })
  },

  reviewLeadManagementRequest: async (id, payload) => {
    return await request(`/lead-management/requests/${id}/review`, {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  // Native Android APK Push Notification FCM Token
  registerFcmToken: async (token, platform = 'android') => {
    return await request('/users/fcm-token', {
      method: 'POST',
      body: JSON.stringify({ token, platform }),
    })
  },

  removeFcmToken: async token => {
    return await request('/users/fcm-token', {
      method: 'DELETE',
      body: JSON.stringify({ token }),
    })
  },

  // Manager Team Management (sees only own team) + Pause Approval Request
  getMyTeamUsers: async () => {
    return await request('/users/my-team', { method: 'GET' })
  },

  submitUserPauseRequest: async payload => {
    return await request('/lead-management/user-pause-request', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  // Non-Connect Lead Recycle (Admin)
  getNonConnectLeads: async (params = {}) => {
    const { poolType = 'non_connect', ...rest } = params
    const query = new URLSearchParams()
    Object.entries(rest).forEach(([k, v]) => {
      if (v !== '' && v != null) query.append(k, String(v))
    })
    const qs = query.toString()
    const basePath = poolType === 'cold' ? '/lead-management/cold/leads' : '/lead-management/non-connect/leads'
    return await request(`${basePath}${qs ? `?${qs}` : ''}`, { method: 'GET' })
  },

  getNonConnectRecycleConfig: async (poolType = 'non_connect') => {
    const basePath = poolType === 'cold' ? '/lead-management/cold/config' : '/lead-management/non-connect/config'
    return await request(basePath, { method: 'GET' })
  },

  saveNonConnectRecycleConfig: async (payload, poolType = 'non_connect') => {
    const basePath = poolType === 'cold' ? '/lead-management/cold/config' : '/lead-management/non-connect/config'
    return await request(basePath, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  triggerNonConnectRecycle: async (payload, poolType = 'non_connect') => {
    const basePath = poolType === 'cold' ? '/lead-management/cold/recycle' : '/lead-management/non-connect/recycle'
    return await request(basePath, {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },
}

export default api
