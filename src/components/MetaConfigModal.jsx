import React, { useState, useEffect, useCallback } from 'react'
import {
  Globe,
  X,
  Check,
  RefreshCw,
  FileSpreadsheet,
  AlertCircle,
  Bell,
  Send,
  Webhook,
  Sliders,
  Users,
  ChevronDown,
  ChevronRight,
  Search,
} from 'lucide-react'
import { api } from '../api'

export default function MetaConfigModal({
  open = false,
  onClose,
  salesReps = [],
  showNotify = null,
  onSyncComplete = null,
}) {
  const [metaTab, setMetaTab] = useState('forms') // 'credentials' | 'forms' | 'alerts'
  const [metaConfig, setMetaConfig] = useState(null)
  const [metaForms, setMetaForms] = useState([])
  const [assigningForm, setAssigningForm] = useState(null)
  const [metaPageIdInput, setMetaPageIdInput] = useState('')
  const [metaAdAccountIdInput, setMetaAdAccountIdInput] = useState('')
  const [metaTokenInput, setMetaTokenInput] = useState('')
  const [metaFormsGroupByCampaign, setMetaFormsGroupByCampaign] = useState(true)
  const [showOtherMetaCampaigns, setShowOtherMetaCampaigns] = useState(false)
  const [metaFormSearch, setMetaFormSearch] = useState('')
  const [expandedMetaCampaigns, setExpandedMetaCampaigns] = useState({})
  const [metaCampaignNotice, setMetaCampaignNotice] = useState('')
  const [metaAutoSync, setMetaAutoSync] = useState(false)
  const [metaAlerts, setMetaAlerts] = useState({
    soundAlert: true,
    browserNotifications: true,
    telegramEnabled: false,
    telegramBotToken: '',
    telegramChatId: '',
    webhookEnabled: false,
    webhookUrl: '',
  })
  const [fetchingMetaForms, setFetchingMetaForms] = useState(false)
  const [savingMetaConfig, setSavingMetaConfig] = useState(false)
  const [savingMetaForms, setSavingMetaForms] = useState(false)
  const [syncingMetaLeads, setSyncingMetaLeads] = useState(false)
  const [testingTelegram, setTestingTelegram] = useState(false)
  const [testingWebhook, setTestingWebhook] = useState(false)

  // Form Leads Preview & Selective Import
  const [showFormPreviewModal, setShowFormPreviewModal] = useState(false)
  const [previewFormId, setPreviewFormId] = useState('')
  const [previewFormName, setPreviewFormName] = useState('')
  const [previewLeads, setPreviewLeads] = useState([])
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewSelectedIds, setPreviewSelectedIds] = useState([])
  const [importingPreview, setImportingPreview] = useState(false)
  const [previewTokenExpired, setPreviewTokenExpired] = useState(false)
  const [previewError, setPreviewError] = useState('')
  const [previewFilter, setPreviewFilter] = useState('all')

  const notify = useCallback(
    (msg, type = 'success') => {
      if (typeof showNotify === 'function') showNotify(msg, type)
    },
    [showNotify]
  )

  useEffect(() => {
    if (!open) return
    setMetaCampaignNotice('')
    api
      .getMetaConfig()
      .then(res => {
        if (!res?.config) return
        setMetaConfig(res.config)
        setMetaPageIdInput(res.config.pageId || '')
        setMetaAdAccountIdInput(res.config.adAccountId || '')
        setMetaAutoSync(Boolean(res.config.autoSync))
        if (res.config.selectedForms && res.config.selectedForms.length > 0) {
          setMetaForms(res.config.selectedForms)
          setMetaTab('forms')
          const hasUnlinkedWithLeads = res.config.selectedForms.some(
            f => !f.campaignName && Number(f.leadsCount || 0) > 0
          )
          if (res.config.hasToken && hasUnlinkedWithLeads) {
            setFetchingMetaForms(true)
            api
              .fetchPageForms({
                pageId: res.config.pageId || undefined,
                adAccountId: res.config.adAccountId || undefined,
              })
              .then(fetchRes => {
                if (fetchRes?.forms) setMetaForms(fetchRes.forms)
                const warn = [fetchRes?.adAccountWarning, fetchRes?.leadLookupWarning].filter(Boolean).join(' • ')
                if (warn) setMetaCampaignNotice(warn)
              })
              .catch(() => {})
              .finally(() => setFetchingMetaForms(false))
          }
        } else {
          setMetaTab('credentials')
        }
        if (res.config.alerts) {
          setMetaAlerts({
            soundAlert: res.config.alerts.soundAlert !== false,
            browserNotifications: res.config.alerts.browserNotifications !== false,
            telegramEnabled: !!res.config.alerts.telegramEnabled,
            telegramBotToken: res.config.alerts.telegramBotToken || '',
            telegramChatId: res.config.alerts.telegramChatId || '',
            webhookEnabled: !!res.config.alerts.webhookEnabled,
            webhookUrl: res.config.alerts.webhookUrl || '',
          })
        }
      })
      .catch(err => notify(err.message || 'Failed to load Meta config', 'error'))
  }, [open, notify])

  if (!open && !showFormPreviewModal) return null

  const handleSaveMetaCredentials = async () => {
    setSavingMetaConfig(true)
    try {
      const payload = {
        pageId: metaPageIdInput.trim(),
        adAccountId: metaAdAccountIdInput.trim(),
        autoSync: metaAutoSync,
        alerts: metaAlerts,
      }
      if (metaTokenInput.trim()) payload.accessToken = metaTokenInput.trim()
      const res = await api.saveMetaConfig(payload)
      setMetaConfig(res.config)
      setMetaTokenInput('')
      notify('Meta Graph API credentials saved successfully', 'success')
    } catch (err) {
      notify(err.message || 'Failed to save Meta credentials', 'error')
    } finally {
      setSavingMetaConfig(false)
    }
  }

  const handleFetchMetaForms = async () => {
    setFetchingMetaForms(true)
    setMetaCampaignNotice('')
    try {
      const payload = {}
      if (metaPageIdInput.trim()) payload.pageId = metaPageIdInput.trim()
      if (metaAdAccountIdInput.trim()) payload.adAccountId = metaAdAccountIdInput.trim()
      if (metaTokenInput.trim()) payload.accessToken = metaTokenInput.trim()

      const res = await api.fetchPageForms(payload)
      if (res?.forms) {
        setMetaForms(res.forms)
        setMetaTab('forms')
        const warn = [res.adAccountWarning, res.leadLookupWarning].filter(Boolean).join(' • ')
        if (warn) setMetaCampaignNotice(warn)
        notify(
          `Connected! Found ${res.forms.length} Lead Ads forms${
            typeof res.mappedCampaignsCount === 'number' ? ` (${res.mappedCampaignsCount} linked to campaigns)` : ''
          }.`,
          'success'
        )
        const confRes = await api.getMetaConfig()
        if (confRes?.config) setMetaConfig(confRes.config)
      }
    } catch (err) {
      notify(err.message || 'Failed to fetch forms from Meta Graph API', 'error')
    } finally {
      setFetchingMetaForms(false)
    }
  }

  const getValidAssignedIds = form => {
    if (!form) return []
    const activeRepIdSet = new Set(salesReps.map(r => String(r.id || r._id)))
    const rawIds = Array.isArray(form.assignedCounselorIds) ? form.assignedCounselorIds.map(String) : []
    return Array.from(new Set(rawIds.filter(id => activeRepIdSet.has(id))))
  }
  const isFormPoolOnly = form => Boolean(form?.routeToPool)
  const isFormAllSelected = form => {
    if (!form || form.routeToPool) return false
    const ids = getValidAssignedIds(form)
    return ids.length === 0 || (salesReps.length > 0 && ids.length >= salesReps.length)
  }
  const isFormCounselorSelected = (form, repId) => {
    if (!form || form.routeToPool) return false
    if (isFormAllSelected(form)) return true
    return getValidAssignedIds(form).includes(String(repId))
  }
  const getAssignedLabel = form => {
    if (!form) return 'All Counselors (Round-Robin)'
    if (form.routeToPool) return 'System Pool (No Auto-Assign)'
    const ids = getValidAssignedIds(form)
    if (ids.length === 0 || (salesReps.length > 0 && ids.length >= salesReps.length)) {
      return 'All Counselors (Round-Robin)'
    }
    if (ids.length === 1) {
      const rep = salesReps.find(r => String(r.id || r._id) === String(ids[0]))
      return rep ? `${rep.name} (Direct 100%)` : '1 Counselor'
    }
    return `${ids.length} Counselors (Round-Robin)`
  }

  const handleToggleForm = formId => {
    setMetaForms(prev => prev.map(f => (f.formId === formId ? { ...f, active: !f.active } : f)))
  }

  const handleToggleCampaignForms = (formIds, targetActive) => {
    const idSet = new Set(formIds.map(String))
    setMetaForms(prev => prev.map(f => (idSet.has(String(f.formId)) ? { ...f, active: targetActive } : f)))
  }

  const handleSaveFormsSelection = async (formsOverride = null) => {
    setSavingMetaForms(true)
    try {
      const sourceForms = Array.isArray(formsOverride) ? formsOverride : metaForms
      const activeRepIdSet = new Set(salesReps.map(r => String(r.id || r._id)))
      const cleanedForms = sourceForms.map(f => {
        const isPool = Boolean(f.routeToPool)
        const rawIds = Array.isArray(f.assignedCounselorIds) ? f.assignedCounselorIds.map(String) : []
        const validIds = Array.from(new Set(rawIds.filter(id => activeRepIdSet.has(id))))
        return {
          ...f,
          routeToPool: isPool,
          assignedCounselorIds: isPool ? [] : validIds.length >= salesReps.length ? [] : validIds,
        }
      })
      const res = await api.saveSelectedForms(cleanedForms)
      notify(res.message || 'Active form selection saved!', 'success')
      setMetaForms(cleanedForms)
      const confRes = await api.getMetaConfig()
      if (confRes?.config) {
        setMetaConfig(confRes.config)
        if (Array.isArray(confRes.config.selectedForms)) setMetaForms(confRes.config.selectedForms)
      }
    } catch (err) {
      notify(err.message || 'Failed to save forms selection', 'error')
    } finally {
      setSavingMetaForms(false)
    }
  }

  const handleToggleAllCounselorsForForm = formId => {
    const targetForm =
      (assigningForm && assigningForm.formId === formId ? assigningForm : null) ||
      metaForms.find(f => f.formId === formId)
    const nextRouteToPool = isFormAllSelected(targetForm)
    setMetaForms(prev =>
      prev.map(f => (f.formId === formId ? { ...f, routeToPool: nextRouteToPool, assignedCounselorIds: [] } : f))
    )
    setAssigningForm(prev =>
      prev && prev.formId === formId ? { ...prev, routeToPool: nextRouteToPool, assignedCounselorIds: [] } : prev
    )
  }

  const handleSetFormPoolOnly = formId => {
    setMetaForms(prev =>
      prev.map(f => (f.formId === formId ? { ...f, routeToPool: true, assignedCounselorIds: [] } : f))
    )
    setAssigningForm(prev =>
      prev && prev.formId === formId ? { ...prev, routeToPool: true, assignedCounselorIds: [] } : prev
    )
  }

  const handleToggleCounselorForForm = (formId, repId) => {
    const targetRepId = String(repId)
    const targetForm =
      (assigningForm && assigningForm.formId === formId ? assigningForm : null) ||
      metaForms.find(f => f.formId === formId)
    let currentIds = getValidAssignedIds(targetForm)
    let nextRouteToPool = false

    if (isFormPoolOnly(targetForm)) {
      currentIds = [targetRepId]
    } else if (isFormAllSelected(targetForm)) {
      const others = salesReps.map(r => String(r.id || r._id)).filter(id => id !== targetRepId)
      if (others.length === 0) {
        currentIds = []
        nextRouteToPool = true
      } else {
        currentIds = others
      }
    } else if (currentIds.includes(targetRepId)) {
      currentIds = currentIds.filter(id => id !== targetRepId)
      if (currentIds.length === 0) nextRouteToPool = true
    } else {
      currentIds = [...currentIds, targetRepId]
      if (salesReps.length > 0 && currentIds.length >= salesReps.length) currentIds = []
    }

    setMetaForms(prev =>
      prev.map(f =>
        f.formId === formId ? { ...f, routeToPool: nextRouteToPool, assignedCounselorIds: currentIds } : f
      )
    )
    setAssigningForm(prev =>
      prev && prev.formId === formId
        ? { ...prev, routeToPool: nextRouteToPool, assignedCounselorIds: currentIds }
        : prev
    )
  }

  const handleTriggerMetaSync = async (forceFullSync = false) => {
    setSyncingMetaLeads(true)
    try {
      const res = await api.syncMetaLeads({ forceFullSync })
      notify(res.message || `Meta sync completed! +${res.addedCount || 0} leads added.`, 'success')
      const confRes = await api.getMetaConfig()
      if (confRes?.config) setMetaConfig(confRes.config)
      onSyncComplete?.()
    } catch (err) {
      notify(err.message || 'Meta sync failed', 'error')
    } finally {
      setSyncingMetaLeads(false)
    }
  }

  const handleTestTelegram = async () => {
    if (!metaAlerts.telegramBotToken || !metaAlerts.telegramChatId) {
      notify('Please provide both Telegram Bot Token and Chat ID', 'error')
      return
    }
    setTestingTelegram(true)
    try {
      const res = await api.testTelegramAlert({
        botToken: metaAlerts.telegramBotToken,
        chatId: metaAlerts.telegramChatId,
      })
      notify(res.message || 'Telegram test message sent!', 'success')
    } catch (err) {
      notify(err.message || 'Telegram delivery failed', 'error')
    } finally {
      setTestingTelegram(false)
    }
  }

  const handleTestWebhook = async () => {
    if (!metaAlerts.webhookUrl) {
      notify('Please provide a Webhook URL', 'error')
      return
    }
    setTestingWebhook(true)
    try {
      const res = await api.testWebhookAlert({ webhookUrl: metaAlerts.webhookUrl })
      notify(res.message || 'Webhook ping sent!', 'success')
    } catch (err) {
      notify(err.message || 'Webhook delivery failed', 'error')
    } finally {
      setTestingWebhook(false)
    }
  }

  const handleSaveAlerts = async () => {
    setSavingMetaConfig(true)
    try {
      await api.saveMetaConfig({ alerts: metaAlerts })
      notify('Alert preferences saved!', 'success')
      const confRes = await api.getMetaConfig()
      if (confRes?.config) setMetaConfig(confRes.config)
    } catch (err) {
      notify(err.message || 'Failed to save alert settings', 'error')
    } finally {
      setSavingMetaConfig(false)
    }
  }

  const handleOpenFormPreview = async (formId, formName) => {
    setPreviewFormId(formId)
    setPreviewFormName(formName)
    setShowFormPreviewModal(true)
    setPreviewLoading(true)
    setPreviewLeads([])
    setPreviewSelectedIds([])
    setPreviewTokenExpired(false)
    setPreviewError('')
    setPreviewFilter('all')

    try {
      const res = await api.previewFormLeads(formId)
      if (res?.leads) {
        setPreviewLeads(res.leads)
        if (res.totalFetched !== undefined) {
          setMetaForms(prev =>
            prev.map(f => (f.formId === formId ? { ...f, leadsCount: res.totalFetched } : f))
          )
        }
        setPreviewSelectedIds(
          res.leads
            .filter(l => l.systemState === 'NOT_IN_SYSTEM' || !l.isExistingInDb)
            .map(l => l.metaLeadId)
        )
      }
    } catch (err) {
      const isExpired = err.isTokenExpired || /expired|token|OAuth/i.test(err.message || '')
      setPreviewTokenExpired(Boolean(isExpired))
      setPreviewError(err.message || 'Failed to preview leads for this form')
      notify(err.message || 'Failed to preview leads', 'error')
    } finally {
      setPreviewLoading(false)
    }
  }

  const handleImportSelectedLeads = async () => {
    if (previewSelectedIds.length === 0) {
      notify('Select at least one lead to add to the pool', 'error')
      return
    }
    const selectedLeadObjects = previewLeads.filter(l => previewSelectedIds.includes(l.metaLeadId))
    setImportingPreview(true)
    try {
      const res = await api.importSelectedLeads(selectedLeadObjects)
      notify(res.message || `Added ${res.addedCount || 0} lead(s) to pool!`, 'success')
      setPreviewLeads(prev =>
        prev.map(l =>
          previewSelectedIds.includes(l.metaLeadId)
            ? { ...l, isExistingInDb: true, systemState: l.assignedAdvisor ? 'ASSIGNED' : 'IN_POOL' }
            : l
        )
      )
      setPreviewSelectedIds([])
      onSyncComplete?.()
    } catch (err) {
      notify(err.message || 'Failed to import selected leads', 'error')
    } finally {
      setImportingPreview(false)
    }
  }

  // Filter & Group forms by Campaign
  const searchQ = metaFormSearch.trim().toLowerCase()
  const filteredForms = metaForms.filter(f => {
    if (!searchQ) return true
    const hay = `${f.formName || ''} ${f.formId || ''} ${f.campaignName || ''} ${f.formTag || ''}`.toLowerCase()
    return hay.includes(searchQ)
  })

  const campaignGroupsMap = new Map()
  for (const f of filteredForms) {
    const campName = f.campaignName || 'Unlinked / Organic Instant Forms'
    if (!campaignGroupsMap.has(campName)) {
      campaignGroupsMap.set(campName, {
        key: campName,
        campaignName: campName,
        isUnlinked: !f.campaignName,
        campaignStatus: f.campaignStatus || '',
        forms: [],
      })
    }
    const g = campaignGroupsMap.get(campName)
    if (f.campaignStatus === 'ACTIVE') g.campaignStatus = 'ACTIVE'
    g.forms.push(f)
  }
  const allCampaignGroups = Array.from(campaignGroupsMap.values()).sort((a, b) => {
    if (a.isUnlinked !== b.isUnlinked) return a.isUnlinked ? 1 : -1
    if ((a.campaignStatus === 'ACTIVE') !== (b.campaignStatus === 'ACTIVE')) {
      return a.campaignStatus === 'ACTIVE' ? -1 : 1
    }
    return a.campaignName.localeCompare(b.campaignName)
  })

  const activeGroups = allCampaignGroups.filter(g => g.campaignStatus === 'ACTIVE')
  const otherGroups = allCampaignGroups.filter(g => g.campaignStatus !== 'ACTIVE')
  const displayedGroups =
    activeGroups.length > 0 && !showOtherMetaCampaigns ? activeGroups : allCampaignGroups

  const filteredPreviewLeads = previewLeads.filter(l => {
    if (previewFilter === 'new') return l.systemState === 'NOT_IN_SYSTEM' || !l.isExistingInDb
    if (previewFilter === 'pool') return l.systemState === 'IN_POOL'
    if (previewFilter === 'assigned') return l.systemState === 'ASSIGNED'
    return true
  })

  return (
    <>
      {open && (
        <div className="modal-overlay" style={{ zIndex: 10000 }}>
          <div className="modal-card" style={{ maxWidth: 920, width: '95%', maxHeight: '90vh', position: 'relative' }}>
            {(fetchingMetaForms || syncingMetaLeads) && (
              <div className="modal-loading-overlay">
                <div className="data-loader-spinner" />
                <div className="data-loader-text">
                  {syncingMetaLeads ? 'Syncing Meta Leads to Pool...' : 'Fetching Meta Lead Forms...'}
                </div>
              </div>
            )}

            <div className="modal-header" style={{ background: '#0f172a' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Globe size={18} color="#38bdf8" />
                <div>
                  <h3 style={{ margin: 0, fontSize: 16 }}>Meta Graph API Integration &amp; Lead Sync</h3>
                  <div style={{ fontSize: 11, color: '#94a3b8' }}>
                    {metaConfig?.pageId ? `Page ID: ${metaConfig.pageId}` : 'Connect Facebook Page & Instant Forms'}
                    {metaConfig?.lastSyncAt && ` • Last Sync: ${new Date(metaConfig.lastSyncAt).toLocaleString('en-IN')}`}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Tabs */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                padding: '10px 18px',
                borderBottom: '1px solid #e2e8f0',
                background: '#f8fafc',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', gap: 6 }}>
                {[
                  { id: 'forms', label: `Campaigns & Forms (${metaForms.length})` },
                  { id: 'credentials', label: 'Credentials & Auto-Sync' },
                  { id: 'alerts', label: 'Alerts & Webhook' },
                ].map(t => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setMetaTab(t.id)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 6,
                      border: 'none',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      background: metaTab === t.id ? '#1b2b6b' : '#e2e8f0',
                      color: metaTab === t.id ? '#fff' : '#334155',
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn-pulse"
                  disabled={syncingMetaLeads || !metaConfig?.hasToken}
                  onClick={() => handleTriggerMetaSync(false)}
                  style={{ fontSize: 12, padding: '6px 12px' }}
                >
                  <RefreshCw size={13} /> Sync New Leads
                </button>
              </div>
            </div>

            <div className="modal-body" style={{ padding: 18, overflowY: 'auto', maxHeight: '64vh' }}>
              {/* TAB 1: CREDENTIALS */}
              {metaTab === 'credentials' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <label style={{ fontSize: 12, fontWeight: 700, color: '#0f172a' }}>
                      Facebook Page ID
                      <input
                        type="text"
                        value={metaPageIdInput}
                        onChange={e => setMetaPageIdInput(e.target.value)}
                        placeholder="e.g. 104829104918234"
                        style={{ width: '100%', padding: '8px 10px', marginTop: 4, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                      />
                    </label>
                    <label style={{ fontSize: 12, fontWeight: 700, color: '#0f172a' }}>
                      Ad Account ID (Optional — for Campaign Linking)
                      <input
                        type="text"
                        value={metaAdAccountIdInput}
                        onChange={e => setMetaAdAccountIdInput(e.target.value)}
                        placeholder="e.g. act_1234567890"
                        style={{ width: '100%', padding: '8px 10px', marginTop: 4, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                      />
                    </label>
                  </div>

                  <label style={{ fontSize: 12, fontWeight: 700, color: '#0f172a' }}>
                    Meta Page / System User Access Token {metaConfig?.hasToken && `(Saved: ${metaConfig.maskedToken})`}
                    <textarea
                      rows={3}
                      value={metaTokenInput}
                      onChange={e => setMetaTokenInput(e.target.value)}
                      placeholder={
                        metaConfig?.hasToken
                          ? 'Leave blank to keep existing saved token, or paste a renewed token...'
                          : 'Paste your Meta Access Token...'
                      }
                      style={{ width: '100%', padding: '8px 10px', marginTop: 4, borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12, fontFamily: 'monospace' }}
                    />
                  </label>

                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: 10,
                      borderRadius: 8,
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      fontSize: 12.5,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={metaAutoSync}
                      onChange={e => setMetaAutoSync(e.target.checked)}
                    />
                    <span>Enable Background Auto-Sync Poller (every 15 mins) alongside Live Webhook</span>
                  </label>

                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-pulse-secondary"
                      disabled={savingMetaConfig}
                      onClick={handleSaveMetaCredentials}
                    >
                      <Check size={14} /> {savingMetaConfig ? 'Saving...' : 'Save Credentials'}
                    </button>
                    <button
                      type="button"
                      className="btn-pulse"
                      disabled={fetchingMetaForms}
                      onClick={handleFetchMetaForms}
                    >
                      <RefreshCw size={14} /> {fetchingMetaForms ? 'Fetching Forms...' : 'Connect & Fetch Lead Forms'}
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 2: CAMPAIGNS & FORMS */}
              {metaTab === 'forms' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {metaCampaignNotice && (
                    <div style={{ padding: '8px 12px', borderRadius: 6, background: '#fffbeb', border: '1px solid #fde68a', fontSize: 12, color: '#92400e' }}>
                      {metaCampaignNotice}
                    </div>
                  )}

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                    <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
                      <Search size={14} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                      <input
                        type="text"
                        value={metaFormSearch}
                        onChange={e => setMetaFormSearch(e.target.value)}
                        placeholder="Search forms, campaigns, tags..."
                        style={{ width: '100%', padding: '6px 10px 6px 28px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12.5 }}
                      />
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      {otherGroups.length > 0 && activeGroups.length > 0 && (
                        <button
                          type="button"
                          className="btn-pulse-secondary"
                          style={{ fontSize: 11.5, padding: '5px 10px' }}
                          onClick={() => setShowOtherMetaCampaigns(p => !p)}
                        >
                          {showOtherMetaCampaigns ? 'Active Campaigns Only' : `Show All (${allCampaignGroups.length})`}
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn-pulse-secondary"
                        style={{ fontSize: 12, padding: '6px 10px' }}
                        onClick={() => setMetaFormsGroupByCampaign(p => !p)}
                      >
                        {metaFormsGroupByCampaign ? 'Flat List' : 'Group by Campaign'}
                      </button>
                      <button
                        type="button"
                        className="btn-pulse-secondary"
                        style={{ fontSize: 12, padding: '6px 10px' }}
                        onClick={handleFetchMetaForms}
                        disabled={fetchingMetaForms}
                      >
                        <RefreshCw size={13} /> Refresh Forms
                      </button>
                      <button
                        type="button"
                        className="btn-pulse"
                        style={{ fontSize: 12, padding: '6px 12px' }}
                        onClick={() => handleSaveFormsSelection()}
                        disabled={savingMetaForms}
                      >
                        <Check size={13} /> {savingMetaForms ? 'Saving...' : 'Save Form Selection'}
                      </button>
                    </div>
                  </div>

                  {metaForms.length === 0 ? (
                    <div style={{ padding: 28, textAlign: 'center', fontSize: 13, color: '#64748b' }}>
                      No forms loaded yet. Go to <strong>Credentials &amp; Auto-Sync</strong> and click <strong>Connect &amp; Fetch Lead Forms</strong>.
                    </div>
                  ) : metaFormsGroupByCampaign ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {displayedGroups.map(group => {
                        const isExpanded = expandedMetaCampaigns[group.key] !== false
                        const groupIds = group.forms.map(f => f.formId)
                        const allOn = group.forms.every(f => f.active)
                        return (
                          <div key={group.key} style={{ border: '1px solid #e2e8f0', borderRadius: 8, overflow: 'hidden' }}>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '8px 12px',
                                background: '#f8fafc',
                                borderBottom: isExpanded ? '1px solid #e2e8f0' : 'none',
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => setExpandedMetaCampaigns(p => ({ ...p, [group.key]: !isExpanded }))}
                                style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: 13, color: '#0f172a' }}
                              >
                                {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                                <span>{group.campaignName}</span>
                                {group.campaignStatus === 'ACTIVE' && (
                                  <span style={{ fontSize: 10, padding: '2px 6px', borderRadius: 99, background: '#dcfce7', color: '#15803d', fontWeight: 800 }}>
                                    ACTIVE
                                  </span>
                                )}
                              </button>
                              <button
                                type="button"
                                className="btn-pulse-secondary"
                                style={{ fontSize: 11, padding: '3px 8px' }}
                                onClick={() => handleToggleCampaignForms(groupIds, !allOn)}
                              >
                                {allOn ? 'Disable Group' : 'Enable Group'}
                              </button>
                            </div>
                            {isExpanded && (
                              <div style={{ display: 'flex', flexDirection: 'column', divideY: '1px solid #f1f5f9' }}>
                                {group.forms.map(form => (
                                  <div
                                    key={form.formId}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      gap: 10,
                                      padding: '10px 12px',
                                      borderTop: '1px solid #f1f5f9',
                                      flexWrap: 'wrap',
                                    }}
                                  >
                                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', flex: 1, minWidth: 220 }}>
                                      <input
                                        type="checkbox"
                                        checked={Boolean(form.active)}
                                        onChange={() => handleToggleForm(form.formId)}
                                      />
                                      <div>
                                        <div style={{ fontWeight: 700, fontSize: 12.5, color: '#0f172a' }}>{form.formName}</div>
                                        <div style={{ fontSize: 11, color: '#64748b' }}>
                                          ID: <code>{form.formId}</code> • Leads: {form.leadsCount || 0} • Routing: <strong>{getAssignedLabel(form)}</strong>
                                        </div>
                                      </div>
                                    </label>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                      <input
                                        type="text"
                                        placeholder="Form Tag"
                                        value={form.formTag || ''}
                                        onChange={e =>
                                          setMetaForms(prev =>
                                            prev.map(f => (f.formId === form.formId ? { ...f, formTag: e.target.value } : f))
                                          )
                                        }
                                        style={{ width: 110, padding: '4px 8px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 11.5 }}
                                      />
                                      <button
                                        type="button"
                                        className="btn-pulse-secondary"
                                        style={{ fontSize: 11.5, padding: '4px 8px' }}
                                        onClick={() => setAssigningForm(form)}
                                      >
                                        <Users size={12} /> Route
                                      </button>
                                      <button
                                        type="button"
                                        className="btn-pulse-secondary"
                                        style={{ fontSize: 11.5, padding: '4px 8px' }}
                                        onClick={() => handleOpenFormPreview(form.formId, form.formName)}
                                      >
                                        <FileSpreadsheet size={12} /> Preview
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {filteredForms.map(form => (
                        <div
                          key={form.formId}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                            padding: '10px 12px',
                            border: '1px solid #e2e8f0',
                            borderRadius: 8,
                            flexWrap: 'wrap',
                          }}
                        >
                          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', flex: 1, minWidth: 220 }}>
                            <input type="checkbox" checked={Boolean(form.active)} onChange={() => handleToggleForm(form.formId)} />
                            <div>
                              <div style={{ fontWeight: 700, fontSize: 12.5, color: '#0f172a' }}>{form.formName}</div>
                              <div style={{ fontSize: 11, color: '#64748b' }}>
                                {form.campaignName || 'No Campaign'} • Leads: {form.leadsCount || 0} • {getAssignedLabel(form)}
                              </div>
                            </div>
                          </label>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <button
                              type="button"
                              className="btn-pulse-secondary"
                              style={{ fontSize: 11.5, padding: '4px 8px' }}
                              onClick={() => setAssigningForm(form)}
                            >
                              <Users size={12} /> Route
                            </button>
                            <button
                              type="button"
                              className="btn-pulse-secondary"
                              style={{ fontSize: 11.5, padding: '4px 8px' }}
                              onClick={() => handleOpenFormPreview(form.formId, form.formName)}
                            >
                              <FileSpreadsheet size={12} /> Preview
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: ALERTS & WEBHOOK */}
              {metaTab === 'alerts' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 14 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 13, marginBottom: 10 }}>
                      <Send size={15} color="#0284c7" />
                      <span>Telegram Bot Alerts</span>
                    </div>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, marginBottom: 10 }}>
                      <input
                        type="checkbox"
                        checked={metaAlerts.telegramEnabled}
                        onChange={e => setMetaAlerts(p => ({ ...p, telegramEnabled: e.target.checked }))}
                      />
                      <span>Enable Telegram Lead Alerts</span>
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      <input
                        type="text"
                        placeholder="Telegram Bot Token"
                        value={metaAlerts.telegramBotToken}
                        onChange={e => setMetaAlerts(p => ({ ...p, telegramBotToken: e.target.value }))}
                        style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12 }}
                      />
                      <input
                        type="text"
                        placeholder="Telegram Chat ID"
                        value={metaAlerts.telegramChatId}
                        onChange={e => setMetaAlerts(p => ({ ...p, telegramChatId: e.target.value }))}
                        style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12 }}
                      />
                    </div>
                    <button
                      type="button"
                      className="btn-pulse-secondary"
                      style={{ marginTop: 10, fontSize: 12 }}
                      onClick={handleTestTelegram}
                      disabled={testingTelegram}
                    >
                      {testingTelegram ? 'Sending...' : 'Send Test Telegram'}
                    </button>
                  </div>

                  <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 14 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 13, marginBottom: 10 }}>
                      <Webhook size={15} color="#4f46e5" />
                      <span>Outbound Webhook</span>
                    </div>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, marginBottom: 10 }}>
                      <input
                        type="checkbox"
                        checked={metaAlerts.webhookEnabled}
                        onChange={e => setMetaAlerts(p => ({ ...p, webhookEnabled: e.target.checked }))}
                      />
                      <span>Enable Outbound Webhook on Meta Lead</span>
                    </label>
                    <input
                      type="text"
                      placeholder="https://your-webhook-url"
                      value={metaAlerts.webhookUrl}
                      onChange={e => setMetaAlerts(p => ({ ...p, webhookUrl: e.target.value }))}
                      style={{ width: '100%', padding: '7px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 12 }}
                    />
                    <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                      <button
                        type="button"
                        className="btn-pulse-secondary"
                        style={{ fontSize: 12 }}
                        onClick={handleTestWebhook}
                        disabled={testingWebhook}
                      >
                        {testingWebhook ? 'Testing...' : 'Test Webhook'}
                      </button>
                      <button
                        type="button"
                        className="btn-pulse"
                        style={{ fontSize: 12 }}
                        onClick={handleSaveAlerts}
                        disabled={savingMetaConfig}
                      >
                        <Check size={14} /> {savingMetaConfig ? 'Saving...' : 'Save Alert Preferences'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="modal-footer" style={{ borderTop: '1px solid #e2e8f0', padding: '12px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>
                Meta Graph API v21.0 • Connected to Database Lead Pool
              </div>
              <button type="button" className="btn-pulse-secondary" onClick={onClose}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FORM COUNSELOR ROUTING POPUP */}
      {assigningForm && (
        <div className="modal-overlay" style={{ zIndex: 10002 }}>
          <div className="modal-card" style={{ maxWidth: 460, width: '95%' }}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Sliders size={15} />
                <span style={{ fontWeight: 700 }}>Route Form: {assigningForm.formName}</span>
              </div>
              <button type="button" className="modal-close-btn" onClick={() => setAssigningForm(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn-pulse-secondary"
                  style={{ flex: 1, fontSize: 12, borderColor: isFormAllSelected(assigningForm) ? '#1b2b6b' : undefined }}
                  onClick={() => handleToggleAllCounselorsForForm(assigningForm.formId)}
                >
                  All Counselors (Round-Robin)
                </button>
                <button
                  type="button"
                  className="btn-pulse-secondary"
                  style={{ flex: 1, fontSize: 12, borderColor: isFormPoolOnly(assigningForm) ? '#d97706' : undefined }}
                  onClick={() => handleSetFormPoolOnly(assigningForm.formId)}
                >
                  System Pool Only
                </button>
              </div>
              <div style={{ maxHeight: 220, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {salesReps.map(rep => {
                  const repId = String(rep.id || rep._id)
                  const checked = isFormCounselorSelected(assigningForm, repId)
                  return (
                    <label
                      key={repId}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '6px 8px',
                        borderRadius: 6,
                        background: checked ? '#f0fdf4' : '#f8fafc',
                        border: '1px solid #e2e8f0',
                        fontSize: 12.5,
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleCounselorForForm(assigningForm.formId, repId)}
                      />
                      <span style={{ fontWeight: 600 }}>{rep.name}</span>
                    </label>
                  )
                })}
              </div>
            </div>
            <div className="modal-footer" style={{ padding: '10px 16px', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn-pulse" onClick={() => setAssigningForm(null)}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FORM LEADS PREVIEW & SELECTIVE IMPORT MODAL */}
      {showFormPreviewModal && (
        <div className="modal-overlay" style={{ zIndex: 10001 }}>
          <div className="modal-card" style={{ maxWidth: 940, width: '95%', maxHeight: '90vh', position: 'relative' }}>
            {(previewLoading || importingPreview) && (
              <div className="modal-loading-overlay">
                <div className="data-loader-spinner" />
                <div className="data-loader-text">
                  {importingPreview ? 'Importing Selected Leads...' : 'Fetching Live Form Leads...'}
                </div>
              </div>
            )}
            <div className="modal-header" style={{ background: '#0f172a' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 15 }}>Form Lead Data Preview: {previewFormName}</h3>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>Form ID: {previewFormId}</div>
              </div>
              <button type="button" onClick={() => setShowFormPreviewModal(false)} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            {previewTokenExpired && (
              <div style={{ padding: '10px 16px', background: '#fffbeb', color: '#92400e', fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertCircle size={16} />
                <span>Meta Access Token Expired. Please update your token in Credentials.</span>
              </div>
            )}
            {previewError && !previewTokenExpired && (
              <div style={{ padding: '10px 16px', background: '#fef2f2', color: '#b91c1c', fontSize: 12.5 }}>{previewError}</div>
            )}

            <div style={{ padding: '10px 16px', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', gap: 6 }}>
                {[
                  { id: 'all', label: `All (${previewLeads.length})` },
                  { id: 'new', label: `New (${previewLeads.filter(l => l.systemState === 'NOT_IN_SYSTEM' || !l.isExistingInDb).length})` },
                  { id: 'pool', label: `In Pool (${previewLeads.filter(l => l.systemState === 'IN_POOL').length})` },
                  { id: 'assigned', label: `Assigned (${previewLeads.filter(l => l.systemState === 'ASSIGNED').length})` },
                ].map(f => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setPreviewFilter(f.id)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: 6,
                      border: 'none',
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                      background: previewFilter === f.id ? '#1b2b6b' : '#f1f5f9',
                      color: previewFilter === f.id ? '#fff' : '#334155',
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn-pulse-secondary"
                  style={{ fontSize: 11.5, padding: '4px 8px' }}
                  onClick={() =>
                    setPreviewSelectedIds(
                      previewLeads
                        .filter(l => l.systemState === 'NOT_IN_SYSTEM' || !l.isExistingInDb)
                        .map(l => l.metaLeadId)
                    )
                  }
                >
                  Select All New
                </button>
                <button
                  type="button"
                  className="btn-pulse-secondary"
                  style={{ fontSize: 11.5, padding: '4px 8px' }}
                  onClick={() => setPreviewSelectedIds([])}
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="modal-body" style={{ padding: 0, overflowY: 'auto', maxHeight: '54vh' }}>
              <table className="leads-table" style={{ width: '100%' }}>
                <thead>
                  <tr>
                    <th style={{ width: 32 }} />
                    <th>Candidate</th>
                    <th>Phone</th>
                    <th>Course / Qualification</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPreviewLeads.map(l => {
                    const checked = previewSelectedIds.includes(l.metaLeadId)
                    return (
                      <tr key={l.metaLeadId}>
                        <td>
                          <input
                            type="checkbox"
                            disabled={l.isExistingInDb}
                            checked={checked}
                            onChange={() =>
                              setPreviewSelectedIds(prev =>
                                prev.includes(l.metaLeadId)
                                  ? prev.filter(id => id !== l.metaLeadId)
                                  : [...prev, l.metaLeadId]
                              )
                            }
                          />
                        </td>
                        <td>
                          <div style={{ fontWeight: 700 }}>{l.fullName}</div>
                          <div style={{ fontSize: 11, color: '#64748b' }}>{l.email || '—'}</div>
                        </td>
                        <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{l.phone || '—'}</td>
                        <td style={{ fontSize: 12 }}>
                          <div>{l.courseProgram || '—'}</div>
                          <div style={{ fontSize: 11, color: '#64748b' }}>{l.qualification || '—'}</div>
                        </td>
                        <td>
                          <span
                            style={{
                              padding: '2px 8px',
                              borderRadius: 99,
                              fontSize: 11,
                              fontWeight: 700,
                              background: l.isExistingInDb ? '#fef3c7' : '#dcfce7',
                              color: l.isExistingInDb ? '#b45309' : '#15803d',
                            }}
                          >
                            {l.systemState === 'ASSIGNED'
                              ? `Assigned (${l.assignedAdvisor || 'Rep'})`
                              : l.systemState === 'IN_POOL'
                                ? 'In Pool'
                                : 'New'}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="modal-footer" style={{ padding: '12px 16px', justifyContent: 'space-between' }}>
              <button type="button" className="btn-pulse-secondary" onClick={() => setShowFormPreviewModal(false)}>
                Close
              </button>
              <button
                type="button"
                className="btn-pulse"
                disabled={importingPreview || previewSelectedIds.length === 0}
                onClick={handleImportSelectedLeads}
              >
                Import Selected ({previewSelectedIds.length})
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
