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
  Radio,
  Key,
  Volume2,
  RotateCcw,
  Zap,
  Layers,
  List,
  Tag,
  Eye,
  ShieldCheck,
  Sliders,
  ChevronDown,
  ChevronRight,
  Search,
} from 'lucide-react'
import { api } from '../api'
import { playChime, requestNotificationPermission, sendDesktopNotification } from '../utils/alertUtils'

export default function MetaConfigModal({
  open = false,
  onClose,
  salesReps = [],
  showNotify = null,
  onSyncComplete = null,
  readOnly = false,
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
  const [browserPermissionState, setBrowserPermissionState] = useState(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  )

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
          setMetaTab(readOnly ? 'forms' : 'credentials')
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
        const mappedText =
          typeof res.mappedCampaignsCount === 'number'
            ? ` (${res.mappedCampaignsCount} linked to campaigns)`
            : ''
        notify(`Connected! Found ${res.forms.length} Lead Ads forms${mappedText}.`, 'success')
        const confRes = await api.getMetaConfig()
        if (confRes?.config) setMetaConfig(confRes.config)
      }
    } catch (err) {
      notify(err.message || 'Failed to fetch forms from Meta Graph API', 'error')
    } finally {
      setFetchingMetaForms(false)
    }
  }

  const handleToggleForm = formId => {
    setMetaForms(prev => prev.map(f => (f.formId === formId ? { ...f, active: !f.active } : f)))
  }

  const handleToggleCampaignForms = (formIds, targetActive) => {
    const idSet = new Set(formIds.map(String))
    setMetaForms(prev => prev.map(f => (idSet.has(String(f.formId)) ? { ...f, active: targetActive } : f)))
  }

  const toggleMetaCampaignCollapse = groupKey => {
    setExpandedMetaCampaigns(prev => ({
      ...prev,
      [groupKey]: !prev[groupKey],
    }))
  }

  const handleSelectAllForms = activeState => {
    setMetaForms(prev => prev.map(f => ({ ...f, active: activeState })))
  }

  const handleSaveFormsSelection = async formsOverride => {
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
        if (Array.isArray(confRes.config.selectedForms)) {
          setMetaForms(confRes.config.selectedForms)
        }
      }
    } catch (err) {
      notify(err.message || 'Failed to save forms selection', 'error')
    } finally {
      setSavingMetaForms(false)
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
      const added = res.addedCount || 0
      notify(res.message || `Meta sync completed! +${added} leads added.`, 'success')
      if (added > 0 && metaAlerts.soundAlert) playChime()
      if (added > 0 && metaAlerts.browserNotifications) {
        sendDesktopNotification(
          'Meta Leads Ingested!',
          `+${added} new candidate leads retrieved from Facebook Lead Ads!`
        )
      }
      const confRes = await api.getMetaConfig()
      if (confRes?.config) setMetaConfig(confRes.config)
      onSyncComplete?.()
    } catch (err) {
      if (err.isTokenExpired || /expired|token/i.test(err.message || '')) {
        notify('Meta Access Token Expired! Please paste a renewed token in Meta Settings.', 'error')
      } else {
        notify(err.message || 'Meta sync failed', 'error')
      }
    } finally {
      setSyncingMetaLeads(false)
    }
  }

  const handleTestChime = () => {
    playChime()
    notify('Playing dual-tone lead chime!', 'success')
  }

  const handleTestBrowserNotification = async () => {
    const perm = await requestNotificationPermission()
    setBrowserPermissionState(perm)
    if (perm === 'granted') {
      sendDesktopNotification(
        'Futureace Academy CRM',
        'Desktop push notifications are enabled! You will be alerted when new leads arrive.'
      )
      notify('Notification permission granted! Sent test alert.', 'success')
    } else if (perm === 'denied') {
      notify('Notification permission was blocked in browser settings.', 'error')
    } else {
      notify('Notification permission not granted.', 'error')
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
      notify(res.message || 'Telegram test message sent successfully!', 'success')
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
      notify(res.message || 'Webhook ping sent successfully!', 'success')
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
      notify('Alert preferences saved successfully!', 'success')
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
        const newLeadIds = res.leads
          .filter(l => l.systemState === 'NOT_IN_SYSTEM' || !l.isExistingInDb)
          .map(l => l.metaLeadId)
        setPreviewSelectedIds(newLeadIds)
      }
    } catch (err) {
      const isExpired = err.isTokenExpired || /expired|token|OAuth/i.test(err.message || '')
      setPreviewTokenExpired(Boolean(isExpired))
      setPreviewError(err.message || 'Failed to preview leads for this form')
      notify(err.message || 'Failed to preview leads for this form', 'error')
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
      const added = res.addedCount || 0
      notify(res.message || `Added ${added} lead(s) to unassigned pool!`, 'success')
      if (added > 0 && metaAlerts.soundAlert) playChime()
      if (added > 0 && metaAlerts.browserNotifications) {
        sendDesktopNotification(
          'Leads Added to Pool!',
          `${added} candidate lead(s) added to the unassigned pool!`
        )
      }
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

  const filteredPreviewLeads = previewLeads.filter(l => {
    if (previewFilter === 'new') return l.systemState === 'NOT_IN_SYSTEM' || !l.isExistingInDb
    if (previewFilter === 'pool') return l.systemState === 'IN_POOL'
    if (previewFilter === 'assigned') return l.systemState === 'ASSIGNED'
    return true
  })

  return (
    <>
      {open && (
        <div className="modal-overlay">
          <div className="modal-card meta-modal-card" style={{ position: 'relative' }}>
            {(fetchingMetaForms || syncingMetaLeads || savingMetaForms || savingMetaConfig) && (
              <div className="modal-loading-overlay">
                <div className="data-loader-spinner" />
                <div className="data-loader-text">
                  {fetchingMetaForms
                    ? 'Connecting to Meta Graph API & Retrieving Forms...'
                    : syncingMetaLeads
                      ? 'Synchronizing Meta Leads & Updating CRM Pool...'
                      : savingMetaForms
                        ? 'Saving Active Form Selection...'
                        : 'Saving Configuration...'}
                </div>
                <div className="data-loader-sub">
                  Graph API v21.0 • Incremental Ingestion &amp; Phone Deduplication
                </div>
              </div>
            )}

            <div className="modal-header" style={{ background: 'linear-gradient(135deg, #1877f2 0%, #0d5cb6 100%)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Globe size={20} color="#ffffff" />
                <div>
                  <h3 style={{ margin: 0, fontSize: 16, color: '#ffffff' }}>Meta Graph API Lead Sync</h3>
                  <div style={{ fontSize: 11, color: 'rgba(255, 255, 255, 0.85)' }}>
                    Direct Facebook Lead Ads Ingestion, Form Filtering &amp; Real-Time Alerts
                  </div>
                </div>
              </div>
              <button
                onClick={onClose}
                style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}
                disabled={fetchingMetaForms || syncingMetaLeads}
              >
                <X size={18} />
              </button>
            </div>

            {/* Sub-tabs Navigation */}
            <div className="meta-sub-tabs">
              <button
                className={`meta-sub-tab-btn ${metaTab === 'forms' ? 'active' : ''}`}
                onClick={() => setMetaTab('forms')}
              >
                <FileSpreadsheet size={15} />
                <span>{readOnly ? 'Select & Save Forms' : 'Select & Save Forms'}</span>
                {metaForms.filter(f => f.active).length > 0 && (
                  <span className="meta-badge-count" style={{ background: '#dbeafe', color: '#1d4ed8' }}>
                    {metaForms.filter(f => f.active).length} Active
                  </span>
                )}
              </button>
              {!readOnly && (
                <>
                  <button
                    className={`meta-sub-tab-btn ${metaTab === 'credentials' ? 'active' : ''}`}
                    onClick={() => setMetaTab('credentials')}
                  >
                    <Key size={15} />
                    <span>Credentials &amp; Page ID</span>
                    {metaConfig?.hasToken && (
                      <span className="meta-badge-count" style={{ background: '#dcfce7', color: '#166534' }}>
                        Connected
                      </span>
                    )}
                  </button>
                  <button
                    className={`meta-sub-tab-btn ${metaTab === 'alerts' ? 'active' : ''}`}
                    onClick={() => setMetaTab('alerts')}
                  >
                    <Bell size={15} />
                    <span>Real-Time Alerts</span>
                    {metaAlerts.soundAlert && <Volume2 size={13} color="#16a34a" />}
                  </button>
                </>
              )}
            </div>

            <div className="modal-body" style={{ maxHeight: '68vh', overflowY: 'auto' }}>
              {/* TAB 1: SELECT & SAVE FORMS */}
              {metaTab === 'forms' && (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>
                        Tracked Lead Generation Forms
                      </div>
                      <div style={{ fontSize: 12, color: '#64748b' }}>
                        Choose which Facebook Lead Ads forms should automatically populate the unassigned CRM lead pool.
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn-pulse-secondary"
                        onClick={handleFetchMetaForms}
                        disabled={fetchingMetaForms || syncingMetaLeads}
                        style={{ fontSize: 12, padding: '6px 12px' }}
                      >
                        <RefreshCw size={13} className={fetchingMetaForms ? 'spin' : ''} />
                        <span>{fetchingMetaForms ? 'Fetching Campaigns...' : 'Refresh Forms & Campaigns'}</span>
                      </button>
                      {!readOnly && (
                        <>
                          <button
                            type="button"
                            className="btn-pulse-secondary"
                            onClick={() => handleTriggerMetaSync(true)}
                            disabled={syncingMetaLeads || metaForms.filter(f => f.active).length === 0}
                            style={{ fontSize: 12, padding: '6px 12px', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                            title="Re-check all historical leads from active forms and import any missing candidates"
                          >
                            <RotateCcw size={13} />
                            <span>Full Resync (All)</span>
                          </button>
                          <button
                            type="button"
                            className="btn-pulse"
                            onClick={() => handleTriggerMetaSync(false)}
                            disabled={syncingMetaLeads || metaForms.filter(f => f.active).length === 0}
                            style={{
                              background: 'linear-gradient(135deg, #1877f2 0%, #0d5cb6 100%)',
                              fontSize: 12,
                              padding: '6px 14px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                            }}
                            title="Fetch only new leads submitted after the last successful sync"
                          >
                            <Zap size={14} />
                            <span>{syncingMetaLeads ? 'Syncing...' : 'Sync Leads Now'}</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Sync status card */}
                  {metaConfig?.lastSyncAt && (
                    <div
                      style={{
                        padding: '10px 14px',
                        borderRadius: 6,
                        background: metaConfig.lastSyncStatus === 'SUCCESS' ? '#f0fdf4' : '#fef2f2',
                        border: `1px solid ${metaConfig.lastSyncStatus === 'SUCCESS' ? '#bbf7d0' : '#fecaca'}`,
                        marginBottom: 14,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: 12,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: '50%',
                            background: metaConfig.lastSyncStatus === 'SUCCESS' ? '#22c55e' : '#ef4444',
                          }}
                        />
                        <span style={{ color: '#334155' }}>
                          Last Synced: <strong>{new Date(metaConfig.lastSyncAt).toLocaleTimeString()}</strong> •{' '}
                          {metaConfig.lastSyncMessage || 'Sync finished'}
                        </span>
                      </div>
                      <span style={{ color: '#64748b' }}>
                        Background Cron: {metaConfig.autoSync ? 'Active (Every 15m)' : 'Standby (Webhook Mode)'}
                      </span>
                    </div>
                  )}

                  {/* Form Search, Grouping & Select Bar */}
                  {metaForms.length > 0 && (() => {
                    const q = metaFormSearch.trim().toLowerCase()
                    const filteredCount = q
                      ? metaForms.filter(
                          f =>
                            String(f.formName || '').toLowerCase().includes(q) ||
                            String(f.formId || '').toLowerCase().includes(q) ||
                            String(f.campaignName || '').toLowerCase().includes(q) ||
                            String(f.adName || '').toLowerCase().includes(q)
                        ).length
                      : metaForms.length
                    const uniqueCampaignsCount = new Set(
                      metaForms.map(f => (f.campaignName || '').trim()).filter(Boolean)
                    ).size
                    const allGroupKeys = Array.from(
                      new Set(metaForms.map(f => (f.campaignName || '').trim() || '__UNLINKED__'))
                    )
                    const anyExpanded = allGroupKeys.some(k => !!expandedMetaCampaigns[k])

                    return (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <div style={{ position: 'relative', flex: '1 1 220px', minWidth: 190 }}>
                            <Search
                              size={14}
                              color="#94a3b8"
                              style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
                            />
                            <input
                              type="text"
                              value={metaFormSearch}
                              onChange={e => setMetaFormSearch(e.target.value)}
                              placeholder="Search campaign, form name, or ID..."
                              style={{
                                width: '100%',
                                padding: '7px 28px 7px 30px',
                                borderRadius: 6,
                                border: '1px solid #cbd5e1',
                                fontSize: 12,
                                outline: 'none',
                                background: '#ffffff',
                                color: '#0f172a',
                              }}
                            />
                            {metaFormSearch && (
                              <button
                                type="button"
                                onClick={() => setMetaFormSearch('')}
                                style={{
                                  position: 'absolute',
                                  right: 6,
                                  top: '50%',
                                  transform: 'translateY(-50%)',
                                  background: 'none',
                                  border: 'none',
                                  color: '#94a3b8',
                                  cursor: 'pointer',
                                  padding: 2,
                                  display: 'inline-flex',
                                }}
                                title="Clear search"
                              >
                                <X size={13} />
                              </button>
                            )}
                          </div>

                          <div style={{ display: 'inline-flex', background: '#f1f5f9', border: '1px solid #e2e8f0', borderRadius: 6, padding: 2 }}>
                            <button
                              type="button"
                              onClick={() => setShowOtherMetaCampaigns(false)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                                padding: '4px 10px',
                                borderRadius: 5,
                                border: 'none',
                                fontSize: 11,
                                fontWeight: 700,
                                cursor: 'pointer',
                                background: !showOtherMetaCampaigns ? '#dcfce7' : 'transparent',
                                color: !showOtherMetaCampaigns ? '#166534' : '#64748b',
                                boxShadow: !showOtherMetaCampaigns ? '0 1px 2px rgba(15,23,42,0.08)' : 'none',
                              }}
                            >
                              <span>Active Only</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowOtherMetaCampaigns(true)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                                padding: '4px 10px',
                                borderRadius: 5,
                                border: 'none',
                                fontSize: 11,
                                fontWeight: 700,
                                cursor: 'pointer',
                                background: showOtherMetaCampaigns ? '#ffffff' : 'transparent',
                                color: showOtherMetaCampaigns ? '#0f172a' : '#64748b',
                                boxShadow: showOtherMetaCampaigns ? '0 1px 2px rgba(15,23,42,0.08)' : 'none',
                              }}
                            >
                              <span>Show Others</span>
                            </button>
                          </div>

                          <div style={{ display: 'inline-flex', background: '#f1f5f9', border: '1px solid #e2e8f0', borderRadius: 6, padding: 2 }}>
                            <button
                              type="button"
                              onClick={() => setMetaFormsGroupByCampaign(true)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                                padding: '4px 10px',
                                borderRadius: 5,
                                border: 'none',
                                fontSize: 11,
                                fontWeight: 700,
                                cursor: 'pointer',
                                background: metaFormsGroupByCampaign ? '#ffffff' : 'transparent',
                                color: metaFormsGroupByCampaign ? '#1d4ed8' : '#64748b',
                                boxShadow: metaFormsGroupByCampaign ? '0 1px 2px rgba(15,23,42,0.08)' : 'none',
                              }}
                            >
                              <Layers size={12} />
                              <span>By Campaign</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setMetaFormsGroupByCampaign(false)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                                padding: '4px 10px',
                                borderRadius: 5,
                                border: 'none',
                                fontSize: 11,
                                fontWeight: 700,
                                cursor: 'pointer',
                                background: !metaFormsGroupByCampaign ? '#ffffff' : 'transparent',
                                color: !metaFormsGroupByCampaign ? '#1d4ed8' : '#64748b',
                                boxShadow: !metaFormsGroupByCampaign ? '0 1px 2px rgba(15,23,42,0.08)' : 'none',
                              }}
                            >
                              <List size={12} />
                              <span>All Forms</span>
                            </button>
                          </div>
                        </div>

                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            padding: '8px 12px',
                            background: '#f8fafc',
                            borderRadius: 6,
                            fontSize: 12,
                          }}
                        >
                          <span style={{ color: '#475569' }}>
                            Showing <strong>{filteredCount}</strong>
                            {q ? ` of ${metaForms.length}` : ''} forms ({metaForms.filter(f => f.active).length} active)
                            {uniqueCampaignsCount > 0 && (
                              <span>
                                {' '}• <strong>{uniqueCampaignsCount}</strong> campaign{uniqueCampaignsCount === 1 ? '' : 's'} linked
                              </span>
                            )}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            {metaFormsGroupByCampaign && allGroupKeys.length > 1 && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = {}
                                    allGroupKeys.forEach(k => {
                                      next[k] = !anyExpanded
                                    })
                                    setExpandedMetaCampaigns(next)
                                  }}
                                  style={{ background: 'none', border: 'none', color: '#475569', cursor: 'pointer', fontWeight: 600, fontSize: 12 }}
                                >
                                  {anyExpanded ? 'Collapse All' : 'Expand All'}
                                </button>
                                <span style={{ color: '#cbd5e1' }}>|</span>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => handleSelectAllForms(true)}
                              style={{ background: 'none', border: 'none', color: '#1877f2', cursor: 'pointer', fontWeight: 600, fontSize: 12 }}
                            >
                              Select All
                            </button>
                            <span style={{ color: '#cbd5e1' }}>|</span>
                            <button
                              type="button"
                              onClick={() => handleSelectAllForms(false)}
                              style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', fontWeight: 600, fontSize: 12 }}
                            >
                              Deselect All
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  })()}

                  {/* Form Checklist */}
                  {metaForms.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '36px 16px', border: '2px dashed #cbd5e1', borderRadius: 8, background: '#f8fafc' }}>
                      <FileSpreadsheet size={36} color="#94a3b8" style={{ marginBottom: 10 }} />
                      <div style={{ fontSize: 15, fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                        No Meta Lead Forms Loaded Yet
                      </div>
                      <div style={{ fontSize: 12, color: '#64748b', maxWidth: 420, margin: '0 auto 16px', lineHeight: 1.5 }}>
                        Provide your Facebook Page Access Token and Page ID in the Credentials tab, then click below to retrieve your live lead forms.
                      </div>
                      <button
                        className="btn-pulse"
                        onClick={() => {
                          if (!metaConfig?.hasToken && !metaTokenInput) setMetaTab('credentials')
                          else handleFetchMetaForms()
                        }}
                        style={{ background: 'linear-gradient(135deg, #1877f2 0%, #0d5cb6 100%)', fontSize: 13, padding: '8px 16px' }}
                      >
                        {!metaConfig?.hasToken && !metaTokenInput ? 'Configure Credentials First' : 'Fetch Forms from Meta'}
                      </button>
                    </div>
                  ) : (() => {
                    const q = metaFormSearch.trim().toLowerCase()
                    const visibleForms = q
                      ? metaForms.filter(
                          f =>
                            String(f.formName || '').toLowerCase().includes(q) ||
                            String(f.formId || '').toLowerCase().includes(q) ||
                            String(f.campaignName || '').toLowerCase().includes(q) ||
                            (Array.isArray(f.linkedCampaigns) &&
                              f.linkedCampaigns.some(lc => String(lc.campaignName || '').toLowerCase().includes(q))) ||
                            String(f.adName || '').toLowerCase().includes(q)
                        )
                      : metaForms

                    if (visibleForms.length === 0) {
                      return (
                        <div style={{ textAlign: 'center', padding: '28px 16px', border: '1px dashed #cbd5e1', borderRadius: 8, background: '#f8fafc' }}>
                          <div style={{ fontSize: 13, fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                            No matching campaigns or forms found
                          </div>
                          <div style={{ fontSize: 12, color: '#64748b', marginBottom: 10 }}>
                            Try another keyword or clear your search filter.
                          </div>
                          <button type="button" onClick={() => setMetaFormSearch('')} className="btn-pulse-secondary" style={{ fontSize: 12, padding: '5px 12px' }}>
                            Clear Search
                          </button>
                        </div>
                      )
                    }

                    const renderMetaFormRow = (form, showCampaignPill = false) => (
                      <div
                        key={form.formId}
                        className={`meta-form-row ${form.active ? 'selected' : ''}`}
                        onClick={() => handleToggleForm(form.formId)}
                        style={{ cursor: 'pointer' }}
                      >
                        <div className="meta-form-info">
                          <div className="meta-form-title">{form.formName}</div>
                          <div className="meta-form-meta">
                            <span>ID: <code>{form.formId}</code></span>
                            <span className={form.status === 'ACTIVE' ? 'meta-badge-active' : 'meta-badge-archived'}>
                              {form.status || 'ACTIVE'}
                            </span>
                            {form.leadsCount !== undefined && (
                              <span className="meta-badge-count">{form.leadsCount} Meta Submissions</span>
                            )}
                            {showCampaignPill && form.campaignName && (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 7px', borderRadius: 4, background: '#eef2ff', color: '#4338ca', fontWeight: 600, fontSize: 11 }}>
                                <Layers size={11} />
                                <span>{form.campaignName}</span>
                              </span>
                            )}
                            {form.adName && (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#64748b', fontSize: 11 }} title={`Ad: ${form.adName}`}>
                                <Tag size={11} color="#94a3b8" />
                                <span>{form.adName}</span>
                              </span>
                            )}
                            {form.locale && (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                <Globe size={11} color="#64748b" />
                                <span>{form.locale}</span>
                              </span>
                            )}
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }} onClick={e => e.stopPropagation()}>
                            <span style={{ fontSize: 11, color: '#475569' }}>
                              Assigned to:{' '}
                              <strong style={{ color: form.routeToPool ? '#7c3aed' : '#0369a1' }}>
                                {getAssignedLabel(form)}
                              </strong>
                            </span>
                            {!readOnly && (
                              <button
                                type="button"
                                onClick={e => {
                                  e.stopPropagation()
                                  setAssigningForm(form)
                                }}
                                style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', borderRadius: 4, padding: '2px 8px', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                              >
                                Change
                              </button>
                            )}
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6 }} onClick={e => e.stopPropagation()}>
                            <Tag size={12} color="#7c3aed" />
                            <input
                              type="text"
                              value={form.formTag || ''}
                              onChange={e => {
                                const val = e.target.value
                                setMetaForms(prev =>
                                  prev.map(f => (String(f.formId) === String(form.formId) ? { ...f, formTag: val } : f))
                                )
                              }}
                              placeholder="Add Form Tag (visible to Sales Advisors, e.g. GDA Batch)"
                              style={{
                                fontSize: 11,
                                padding: '3px 8px',
                                borderRadius: 5,
                                border: '1px solid #cbd5e1',
                                background: form.formTag ? '#f5f3ff' : '#fff',
                                color: '#4c1d95',
                                fontWeight: form.formTag ? 700 : 400,
                                width: 280,
                                maxWidth: '100%',
                              }}
                            />
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginLeft: 16 }}>
                          <button
                            type="button"
                            className="btn-pulse-secondary"
                            onClick={e => {
                              e.stopPropagation()
                              handleOpenFormPreview(form.formId, form.formName)
                            }}
                            style={{ fontSize: 12, padding: '5px 11px', display: 'inline-flex', alignItems: 'center', gap: 5, background: '#eff6ff', borderColor: '#bfdbfe', color: '#1d4ed8', fontWeight: 600 }}
                          >
                            <Eye size={13} />
                            <span>View Leads</span>
                          </button>

                          <label className="toggle-switch" onClick={e => e.stopPropagation()} title="Toggle active for auto sync">
                            <input type="checkbox" checked={!!form.active} onChange={() => handleToggleForm(form.formId)} />
                            <span className="toggle-slider" />
                          </label>
                        </div>
                      </div>
                    )

                    if (!metaFormsGroupByCampaign) {
                      return <div style={{ display: 'flex', flexDirection: 'column' }}>{visibleForms.map(form => renderMetaFormRow(form, true))}</div>
                    }

                    // Group visibleForms by Campaign Name (expanding linkedCampaigns identically to AdminDashboard)
                    const groupMap = new Map()
                    visibleForms.forEach(form => {
                      const linked =
                        Array.isArray(form.linkedCampaigns) && form.linkedCampaigns.length > 0
                          ? form.linkedCampaigns.filter(lc => (lc.campaignName || '').trim())
                          : (form.campaignName || '').trim()
                            ? [{ campaignName: form.campaignName.trim(), campaignStatus: form.campaignStatus || '' }]
                            : []

                      if (linked.length === 0) {
                        const key = '__UNLINKED__'
                        if (!groupMap.has(key)) {
                          groupMap.set(key, { key, label: 'Other / No Campaign Linked Yet', isUnlinked: true, campaignStatus: '', forms: [] })
                        }
                        groupMap.get(key).forms.push(form)
                        return
                      }

                      linked.forEach(lc => {
                        const rawCampaign = (lc.campaignName || '').trim()
                        const matchesDirect =
                          !q ||
                          rawCampaign.toLowerCase().includes(q) ||
                          String(form.formName || '').toLowerCase().includes(q) ||
                          String(form.formId || '').toLowerCase().includes(q) ||
                          String(form.adName || '').toLowerCase().includes(q)
                        if (!matchesDirect) return

                        const key = rawCampaign
                        if (!groupMap.has(key)) {
                          groupMap.set(key, { key, label: rawCampaign, isUnlinked: false, campaignStatus: lc.campaignStatus || form.campaignStatus || '', forms: [] })
                        }
                        const grp = groupMap.get(key)
                        if (!grp.forms.some(existing => String(existing.formId) === String(form.formId))) {
                          grp.forms.push(form)
                        }
                        if (String(lc.campaignStatus || '').toUpperCase() === 'ACTIVE') {
                          grp.campaignStatus = 'ACTIVE'
                        } else if (!grp.campaignStatus && lc.campaignStatus) {
                          grp.campaignStatus = lc.campaignStatus
                        }
                      })
                    })

                    const allCampaignGroups = Array.from(groupMap.values()).sort((a, b) => {
                      if (a.isUnlinked !== b.isUnlinked) return a.isUnlinked ? 1 : -1
                      const aIsActiveCamp = String(a.campaignStatus || '').toUpperCase() === 'ACTIVE'
                      const bIsActiveCamp = String(b.campaignStatus || '').toUpperCase() === 'ACTIVE'
                      if (aIsActiveCamp !== bIsActiveCamp) return aIsActiveCamp ? -1 : 1
                      const aActive = a.forms.filter(f => f.active).length
                      const bActive = b.forms.filter(f => f.active).length
                      if (aActive !== bActive) return bActive - aActive
                      const aLeads = a.forms.reduce((sum, f) => sum + (Number(f.leadsCount) || 0), 0)
                      const bLeads = b.forms.reduce((sum, f) => sum + (Number(f.leadsCount) || 0), 0)
                      if (aLeads !== bLeads) return bLeads - aLeads
                      return a.label.localeCompare(b.label)
                    })

                    const campaignGroups = showOtherMetaCampaigns
                      ? allCampaignGroups
                      : allCampaignGroups.filter(g => !g.isUnlinked && String(g.campaignStatus || '').toUpperCase() === 'ACTIVE')

                    if (campaignGroups.length === 0) {
                      return (
                        <div style={{ textAlign: 'center', padding: '28px 16px', border: '1px dashed #cbd5e1', borderRadius: 8, background: '#f8fafc' }}>
                          <div style={{ fontSize: 13, fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                            No ACTIVE campaigns found{q ? ` matching "${metaFormSearch}"` : ''}
                          </div>
                          <div style={{ fontSize: 12, color: '#64748b', marginBottom: 12 }}>
                            Showing Active Campaigns only by default. Click below to view paused or other campaigns, or re-fetch with your Ad Account ID.
                          </div>
                          <button type="button" onClick={() => setShowOtherMetaCampaigns(true)} className="btn-pulse-secondary" style={{ fontSize: 12, padding: '6px 14px' }}>
                            Show Other / Paused Campaigns ({allCampaignGroups.length})
                          </button>
                        </div>
                      )
                    }

                    return (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {campaignGroups.map(group => {
                          const isCollapsed = !expandedMetaCampaigns[group.key]
                          const activeInGroup = group.forms.filter(f => f.active).length
                          const totalLeadsInGroup = group.forms.reduce((sum, f) => sum + (Number(f.leadsCount) || 0), 0)
                          const allGroupActive = activeInGroup === group.forms.length
                          const statusUpper = String(group.campaignStatus || '').toUpperCase()

                          return (
                            <div
                              key={group.key}
                              style={{
                                border: group.isUnlinked ? '1px solid #e2e8f0' : '1px solid #cbd5e1',
                                borderRadius: 10,
                                overflow: 'hidden',
                                background: '#ffffff',
                              }}
                            >
                              <div
                                onClick={() => toggleMetaCampaignCollapse(group.key)}
                                style={{
                                  display: 'flex',
                                  flexWrap: 'wrap',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: 10,
                                  padding: '10px 14px',
                                  background: group.isUnlinked ? '#f8fafc' : activeInGroup > 0 ? '#eff6ff' : '#f8fafc',
                                  borderBottom: isCollapsed ? 'none' : '1px solid #e2e8f0',
                                  cursor: 'pointer',
                                  userSelect: 'none',
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: '1 1 240px' }}>
                                  {isCollapsed ? <ChevronRight size={16} color="#475569" style={{ flexShrink: 0 }} /> : <ChevronDown size={16} color="#475569" style={{ flexShrink: 0 }} />}
                                  <Layers size={15} color={group.isUnlinked ? '#94a3b8' : '#1d4ed8'} style={{ flexShrink: 0 }} />
                                  <span style={{ fontSize: 13, fontWeight: 800, color: group.isUnlinked ? '#475569' : '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={group.label}>
                                    {group.label}
                                  </span>
                                  {statusUpper && (
                                    <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 4, flexShrink: 0, background: statusUpper === 'ACTIVE' ? '#dcfce7' : '#fef3c7', color: statusUpper === 'ACTIVE' ? '#166534' : '#92400e' }}>
                                      {statusUpper}
                                    </span>
                                  )}
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }} onClick={e => e.stopPropagation()}>
                                  <span style={{ fontSize: 11, color: '#475569', fontWeight: 600 }}>
                                    {activeInGroup}/{group.forms.length} active
                                  </span>
                                  <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 12, background: '#ffffff', border: '1px solid #e2e8f0', color: '#334155' }}>
                                    {totalLeadsInGroup} submissions
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleCampaignForms(group.forms.map(f => f.formId), !allGroupActive)}
                                    style={{
                                      background: allGroupActive ? '#ffffff' : '#1d4ed8',
                                      color: allGroupActive ? '#475569' : '#ffffff',
                                      border: allGroupActive ? '1px solid #cbd5e1' : '1px solid #1d4ed8',
                                      borderRadius: 5,
                                      padding: '3px 9px',
                                      fontSize: 11,
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                    }}
                                  >
                                    {allGroupActive ? 'Disable Group' : 'Enable All'}
                                  </button>
                                </div>
                              </div>

                              {!isCollapsed && (
                                <div style={{ padding: '10px 10px 2px 10px', display: 'flex', flexDirection: 'column' }}>
                                  {group.isUnlinked && (
                                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 11, color: '#64748b', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 6, padding: '7px 10px', marginBottom: 8 }}>
                                      <span>
                                        {metaCampaignNotice
                                          ? `Meta API note: ${metaCampaignNotice}`
                                          : !metaConfig?.adAccountId
                                            ? 'Click Refresh to link forms with Meta submissions to their Campaigns. Add your Ad Account ID in Credentials to also map 0-submission forms.'
                                            : 'Forms here either have 0 submissions or were not returned by active Ads in Meta.'}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={handleFetchMetaForms}
                                        disabled={fetchingMetaForms}
                                        style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', borderRadius: 5, padding: '3px 9px', fontSize: 11, fontWeight: 700, cursor: 'pointer', flexShrink: 0 }}
                                      >
                                        {fetchingMetaForms ? 'Fetching...' : 'Fetch Campaigns Now'}
                                      </button>
                                    </div>
                                  )}
                                  {group.forms.map(form => renderMetaFormRow(form, false))}
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )
                  })()}

                  {metaForms.length > 0 && (
                    <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                      <button
                        className="btn-pulse"
                        onClick={handleSaveFormsSelection}
                        disabled={savingMetaForms}
                        style={{ background: '#0f172a', padding: '9px 18px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      >
                        <Check size={15} />
                        <span>{savingMetaForms ? 'Saving...' : 'Save Form Selection'}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: CREDENTIALS & PAGE ID */}
              {!readOnly && metaTab === 'credentials' && (
                <div>
                  <div style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', marginBottom: 4 }}>
                      Facebook Page &amp; Graph API Access Token
                    </div>
                    <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.5 }}>
                      Enter your Meta Page ID and Page Access Token. Tokens are securely encrypted and stored in Database Atlas and never exposed in client payloads.
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 6 }}>
                        FACEBOOK PAGE ID
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 535206066342370"
                        value={metaPageIdInput}
                        onChange={e => setMetaPageIdInput(e.target.value)}
                        style={{ width: '100%', padding: '10px 12px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13, outline: 'none' }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 6 }}>
                        META AD ACCOUNT ID (OPTIONAL — FOR 0-LEAD CAMPAIGN GROUPING)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 10183628... (from Ads Manager top dropdown)"
                        value={metaAdAccountIdInput}
                        onChange={e => setMetaAdAccountIdInput(e.target.value)}
                        style={{ width: '100%', padding: '10px 12px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13, outline: 'none' }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 6 }}>
                        META PAGE ACCESS TOKEN (Never-Expiring System or Page Token)
                      </label>
                      {metaConfig?.hasToken && (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 6, marginBottom: 8, fontSize: 12 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#166534' }}>
                            <ShieldCheck size={15} />
                            <span>Active Token Saved: <code>{metaConfig.maskedToken}</code></span>
                          </div>
                          <span style={{ fontSize: 11, color: '#15803d', fontWeight: 600 }}>Secured in DB</span>
                        </div>
                      )}
                      <input
                        type="password"
                        placeholder={metaConfig?.hasToken ? 'Paste new token to replace existing token...' : 'EAAG...'}
                        value={metaTokenInput}
                        onChange={e => setMetaTokenInput(e.target.value)}
                        style={{ width: '100%', padding: '10px 12px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13, outline: 'none', fontFamily: 'monospace' }}
                      />
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 6 }}>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>
                          Background Cron Poller (Standby)
                        </div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>
                          Standby by default: Meta Webhook provides immediate real-time auto round-robin allocation
                        </div>
                      </div>
                      <label className="toggle-switch">
                        <input type="checkbox" checked={metaAutoSync} onChange={e => setMetaAutoSync(e.target.checked)} />
                        <span className="toggle-slider" />
                      </label>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                      <button
                        className="btn-pulse-secondary"
                        onClick={handleFetchMetaForms}
                        disabled={savingMetaConfig || fetchingMetaForms || (!metaConfig?.hasToken && !metaTokenInput)}
                      >
                        <RefreshCw size={14} className={fetchingMetaForms ? 'spin' : ''} />
                        <span>Test &amp; Fetch Forms</span>
                      </button>
                      <button
                        className="btn-pulse"
                        onClick={handleSaveMetaCredentials}
                        disabled={savingMetaConfig}
                        style={{ background: 'linear-gradient(135deg, #1877f2 0%, #0d5cb6 100%)', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      >
                        <Check size={15} />
                        <span>{savingMetaConfig ? 'Saving...' : 'Save Credentials'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: REAL-TIME ALERTS SETUP */}
              {!readOnly && metaTab === 'alerts' && (
                <div>
                  <div style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', marginBottom: 4 }}>
                      Real-Time Lead Pool Arrival Alerts
                    </div>
                    <div style={{ fontSize: 12, color: '#64748b' }}>
                      Get notified the moment a candidate fills out a Facebook lead ad so your admissions counselors can call immediately.
                    </div>
                  </div>

                  <div className="alert-channel-card">
                    <div className="alert-channel-header">
                      <div className="alert-channel-title">
                        <Volume2 size={18} color="#0284c7" />
                        <span>In-App Audio Chime (Dual-Tone Web Audio)</span>
                      </div>
                      <label className="toggle-switch">
                        <input type="checkbox" checked={metaAlerts.soundAlert} onChange={e => setMetaAlerts(prev => ({ ...prev, soundAlert: e.target.checked }))} />
                        <span className="toggle-slider" />
                      </label>
                    </div>
                    <button className="btn-pulse-secondary" onClick={handleTestChime} style={{ fontSize: 12, padding: '5px 12px', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Volume2 size={13} />
                      <span>Test Chime Sound</span>
                    </button>
                  </div>

                  <div className="alert-channel-card">
                    <div className="alert-channel-header">
                      <div className="alert-channel-title">
                        <Bell size={18} color="#f59e0b" />
                        <span>Desktop Browser Push Notifications</span>
                      </div>
                      <label className="toggle-switch">
                        <input type="checkbox" checked={metaAlerts.browserNotifications} onChange={e => setMetaAlerts(prev => ({ ...prev, browserNotifications: e.target.checked }))} />
                        <span className="toggle-slider" />
                      </label>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <button className="btn-pulse-secondary" onClick={handleTestBrowserNotification} style={{ fontSize: 12, padding: '5px 12px', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <Bell size={13} />
                        <span>Enable &amp; Test Push Notification</span>
                      </button>
                      <span style={{ fontSize: 11, color: browserPermissionState === 'granted' ? '#16a34a' : '#94a3b8' }}>
                        Permission: <strong>{browserPermissionState}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="alert-channel-card">
                    <div className="alert-channel-header">
                      <div className="alert-channel-title">
                        <Send size={18} color="#0088cc" />
                        <span>Telegram Channel / Group Alert Bot</span>
                      </div>
                      <label className="toggle-switch">
                        <input type="checkbox" checked={metaAlerts.telegramEnabled} onChange={e => setMetaAlerts(prev => ({ ...prev, telegramEnabled: e.target.checked }))} />
                        <span className="toggle-slider" />
                      </label>
                    </div>
                    {metaAlerts.telegramEnabled && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 10 }}>
                        <input type="text" placeholder="Telegram Bot Token" value={metaAlerts.telegramBotToken} onChange={e => setMetaAlerts(prev => ({ ...prev, telegramBotToken: e.target.value }))} style={{ width: '100%', padding: '8px 10px', fontSize: 12, borderRadius: 5, border: '1px solid #cbd5e1' }} />
                        <input type="text" placeholder="Telegram Chat ID" value={metaAlerts.telegramChatId} onChange={e => setMetaAlerts(prev => ({ ...prev, telegramChatId: e.target.value }))} style={{ width: '100%', padding: '8px 10px', fontSize: 12, borderRadius: 5, border: '1px solid #cbd5e1' }} />
                        <button className="btn-pulse-secondary" onClick={handleTestTelegram} disabled={testingTelegram} style={{ fontSize: 12, padding: '5px 12px', alignSelf: 'flex-start' }}>
                          {testingTelegram ? 'Sending Test...' : 'Send Test Telegram Alert'}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="alert-channel-card">
                    <div className="alert-channel-header">
                      <div className="alert-channel-title">
                        <Radio size={18} color="#8b5cf6" />
                        <span>Custom Webhook / Zapier / Make Integration</span>
                      </div>
                      <label className="toggle-switch">
                        <input type="checkbox" checked={metaAlerts.webhookEnabled} onChange={e => setMetaAlerts(prev => ({ ...prev, webhookEnabled: e.target.checked }))} />
                        <span className="toggle-slider" />
                      </label>
                    </div>
                    {metaAlerts.webhookEnabled && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 10 }}>
                        <input type="url" placeholder="https://hooks.zapier.com/hooks/catch/..." value={metaAlerts.webhookUrl} onChange={e => setMetaAlerts(prev => ({ ...prev, webhookUrl: e.target.value }))} style={{ width: '100%', padding: '8px 10px', fontSize: 12, borderRadius: 5, border: '1px solid #cbd5e1' }} />
                        <button className="btn-pulse-secondary" onClick={handleTestWebhook} disabled={testingWebhook} style={{ fontSize: 12, padding: '5px 12px', alignSelf: 'flex-start' }}>
                          {testingWebhook ? 'Sending...' : 'Test Webhook Ping'}
                        </button>
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
                    <button
                      className="btn-pulse"
                      onClick={handleSaveAlerts}
                      disabled={savingMetaConfig}
                      style={{ background: 'linear-gradient(135deg, #1877f2 0%, #0d5cb6 100%)', display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 18px' }}
                    >
                      <Check size={15} />
                      <span>{savingMetaConfig ? 'Saving...' : 'Save Alert Preferences'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="modal-footer" style={{ borderTop: '1px solid #e2e8f0', padding: '12px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>
                Meta Graph API v21.0 • Connected to Database Lead Pool
              </div>
              <button
                className="btn-pulse-secondary"
                onClick={onClose}
                disabled={fetchingMetaForms || syncingMetaLeads}
              >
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
                      <input type="checkbox" checked={checked} onChange={() => handleToggleCounselorForForm(assigningForm.formId, repId)} />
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
          <div className="modal-card" style={{ maxWidth: 960, width: '95%', maxHeight: '92vh', position: 'relative' }}>
            {(previewLoading || importingPreview) && (
              <div className="modal-loading-overlay">
                <div className="data-loader-spinner" />
                <div className="data-loader-text">
                  {importingPreview ? 'Adding Selected Leads to Pool...' : 'Fetching Live Form Leads from Meta Graph API...'}
                </div>
              </div>
            )}
            <div className="modal-header" style={{ background: '#0f172a' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <FileSpreadsheet size={18} color="#38bdf8" />
                  <h3 style={{ margin: 0, fontSize: 16 }}>Form Lead Data Preview: {previewFormName}</h3>
                </div>
                <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                  Form ID: <code>{previewFormId}</code> • Inspect candidate submissions before adding to pool
                </div>
              </div>
              <button onClick={() => setShowFormPreviewModal(false)} disabled={importingPreview} style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            {previewTokenExpired && (
              <div style={{ padding: '10px 16px', background: '#fffbeb', color: '#92400e', fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertCircle size={16} />
                <span>Meta Access Token Expired. Please update your token in Credentials &amp; Page ID.</span>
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
              {!readOnly && (
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn-pulse-secondary"
                    style={{ fontSize: 11.5, padding: '4px 8px' }}
                    onClick={() =>
                      setPreviewSelectedIds(
                        previewLeads.filter(l => l.systemState === 'NOT_IN_SYSTEM' || !l.isExistingInDb).map(l => l.metaLeadId)
                      )
                    }
                  >
                    Select All New
                  </button>
                  <button type="button" className="btn-pulse-secondary" style={{ fontSize: 11.5, padding: '4px 8px' }} onClick={() => setPreviewSelectedIds([])}>
                    Clear
                  </button>
                </div>
              )}
            </div>

            <div className="modal-body" style={{ padding: 0, overflowY: 'auto', maxHeight: '54vh' }}>
              <table className="leads-table" style={{ width: '100%' }}>
                <thead>
                  <tr>
                    {!readOnly && <th style={{ width: 32 }} />}
                    <th>Candidate</th>
                    <th>Phone</th>
                    <th>Course / Qualification</th>
                    <th>Arrived</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPreviewLeads.map(l => {
                    const checked = previewSelectedIds.includes(l.metaLeadId)
                    return (
                      <tr key={l.metaLeadId}>
                        {!readOnly && (
                          <td>
                            <input
                              type="checkbox"
                              disabled={l.isExistingInDb}
                              checked={checked}
                              onChange={() =>
                                setPreviewSelectedIds(prev =>
                                  prev.includes(l.metaLeadId) ? prev.filter(id => id !== l.metaLeadId) : [...prev, l.metaLeadId]
                                )
                              }
                            />
                          </td>
                        )}
                        <td>
                          <div style={{ fontWeight: 700 }}>{l.fullName}</div>
                          <div style={{ fontSize: 11, color: '#64748b' }}>{l.email || '—'}</div>
                        </td>
                        <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{l.phone || '—'}</td>
                        <td style={{ fontSize: 12 }}>
                          <div>{l.courseProgram || '—'}</div>
                          <div style={{ fontSize: 11, color: '#64748b' }}>{l.qualification || '—'}</div>
                        </td>
                        <td style={{ fontSize: 11.5, color: '#475569', whiteSpace: 'nowrap' }}>
                          {l.createdTime ? (
                            <>
                              <div>{new Date(l.createdTime).toLocaleDateString('en-IN')}</div>
                              <div style={{ fontSize: 10.5, color: '#64748b' }}>
                                {new Date(l.createdTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                              </div>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td>
                          <span style={{ padding: '2px 8px', borderRadius: 99, fontSize: 11, fontWeight: 700, background: l.isExistingInDb ? '#fef3c7' : '#dcfce7', color: l.isExistingInDb ? '#b45309' : '#15803d' }}>
                            {l.systemState === 'ASSIGNED' ? `Assigned (${l.assignedAdvisor || 'Rep'})` : l.systemState === 'IN_POOL' ? 'In Pool' : 'New'}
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
              {!readOnly && (
                <button type="button" className="btn-pulse" disabled={importingPreview || previewSelectedIds.length === 0} onClick={handleImportSelectedLeads}>
                  Import Selected ({previewSelectedIds.length})
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
