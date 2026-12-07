import React, { useState, useEffect, useCallback } from 'react'
import {
  Link2,
  Plus,
  Copy,
  Check,
  ExternalLink,
  Users,
  GraduationCap,
  FileText,
  Trash2,
  ArrowLeft,
  RefreshCw,
  ToggleLeft,
  ToggleRight,
  Search,
  UserCheck,
  Shuffle,
  SlidersHorizontal,
  QrCode,
  Download,
  X,
} from 'lucide-react'
import QRCode from 'qrcode'
import { api } from '../api'

export default function PublicLinksView({ crmMeta, showToast }) {
  const [links, setLinks] = useState([])
  const [loading, setLoading] = useState(true)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [copiedId, setCopiedId] = useState(null)

  // QR Code Generator Modal State
  const [qrLink, setQrLink] = useState(null)
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [qrGenerating, setQrGenerating] = useState(false)

  // Selected card drilldown & assignment state
  const [selectedLink, setSelectedLink] = useState(null)
  const [linkLeads, setLinkLeads] = useState([])
  const [eligibleReps, setEligibleReps] = useState([])
  const [isAdminScope, setIsAdminScope] = useState(true)
  const [leadsLoading, setLeadsLoading] = useState(false)
  const [leadSearch, setLeadSearch] = useState('')
  const [assignFilter, setAssignFilter] = useState('all') // 'all' | 'unassigned' | 'assigned'
  const [selectedLeadIds, setSelectedLeadIds] = useState([])
  const [assignMode, setAssignMode] = useState('round_robin_all') // 'round_robin_all' | 'round_robin_selected' | 'single_rep'
  const [selectedRepIds, setSelectedRepIds] = useState([])
  const [singleRepId, setSingleRepId] = useState('')
  const [assigning, setAssigning] = useState(false)
  const [rowAssigningId, setRowAssigningId] = useState(null)

  // Create form state (College form defaults Auto Round-Robin to OFF)
  const [formState, setFormState] = useState({
    name: '',
    formType: 'college',
    leadSource: 'College',
    description: '',
    autoRoundRobin: false,
  })
  const [creating, setCreating] = useState(false)

  const leadSources = (crmMeta?.leadSources || ['College', 'Workshop', 'Instagram', 'Facebook', 'Referral', 'Other']).filter(
    s => s && !/^manual(\s+entry)?$/i.test(String(s).trim())
  )

  const loadLinks = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.getPublicFormLinks()
      if (res?.success) {
        setLinks(res.links || [])
      }
    } catch (err) {
      showToast?.(err.message || 'Failed to load public form links', 'error')
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    loadLinks()
  }, [loadLinks])

  const getShareUrl = slug => {
    const isLocal =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    const base = isLocal
      ? window.location.origin
      : (import.meta.env.VITE_PUBLIC_FORM_BASE_URL || 'https://admissions.futureaceacademy.com').replace(/\/+$/, '')
    return `${base}/form/${slug}`
  }

  const handleCopy = (e, link) => {
    e.stopPropagation()
    const url = getShareUrl(link.slug)
    navigator.clipboard?.writeText(url)
    setCopiedId(link.id)
    showToast?.('Shareable link copied to clipboard!')
    setTimeout(() => setCopiedId(null), 2000)
  }

  const handleOpenQrModal = async (e, link) => {
    e?.stopPropagation?.()
    setQrLink(link)
    setQrDataUrl('')
    setQrGenerating(true)
    try {
      const url = getShareUrl(link.slug)
      // High-res QR with pure white background and generous 6-module quiet-zone gap
      const dataUrl = await QRCode.toDataURL(url, {
        width: 1024,
        margin: 6,
        errorCorrectionLevel: 'H',
        color: {
          dark: '#0f172a',
          light: '#ffffff',
        },
      })
      setQrDataUrl(dataUrl)
    } catch (err) {
      showToast?.(err.message || 'Failed to generate QR code', 'error')
    } finally {
      setQrGenerating(false)
    }
  }

  const handleDownloadCleanQr = () => {
    if (!qrLink || !qrDataUrl) return
    const safeName = String(qrLink.name || qrLink.slug || 'form')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
    // Wrap inside an extra generous pure-white quiet-zone canvas (1200x1200) so QR always has clean white spacing
    const img = new Image()
    img.onload = () => {
      const size = 1200
      const pad = 88
      const canvas = document.createElement('canvas')
      canvas.width = size
      canvas.height = size
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, size, size)
      ctx.drawImage(img, pad, pad, size - pad * 2, size - pad * 2)
      const linkEl = document.createElement('a')
      linkEl.href = canvas.toDataURL('image/png')
      linkEl.download = `${safeName}_QR.png`
      linkEl.click()
      showToast?.('Clean white-background QR PNG downloaded!')
    }
    img.src = qrDataUrl
  }

  const handleDownloadPosterQr = () => {
    if (!qrLink || !qrDataUrl) return
    const safeName = String(qrLink.name || qrLink.slug || 'form')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
    const url = getShareUrl(qrLink.slug)
    const img = new Image()
    img.onload = () => {
      const width = 1080
      const height = 1320
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')

      // Pure white background
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, width, height)

      // Subtle border frame
      ctx.strokeStyle = '#e2e8f0'
      ctx.lineWidth = 4
      ctx.strokeRect(36, 36, width - 72, height - 72)

      // Header text
      ctx.fillStyle = '#0f172a'
      ctx.font = 'bold 42px system-ui, -apple-system, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(String(qrLink.name || 'Application Form').slice(0, 38), width / 2, 130)

      ctx.fillStyle = '#0369a1'
      ctx.font = 'bold 24px system-ui, -apple-system, sans-serif'
      ctx.fillText(
        qrLink.formType === 'college' ? 'COLLEGE APPLICATION FORM' : 'ADMISSIONS INQUIRY FORM',
        width / 2,
        178
      )

      // QR Code with generous white gap around it
      const qrSize = 780
      const qrX = (width - qrSize) / 2
      const qrY = 230
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(qrX - 30, qrY - 30, qrSize + 60, qrSize + 60)
      ctx.drawImage(img, qrX, qrY, qrSize, qrSize)

      // Footer instruction
      ctx.fillStyle = '#0f172a'
      ctx.font = 'bold 32px system-ui, -apple-system, sans-serif'
      ctx.fillText('Scan QR Code to Apply', width / 2, 1110)

      ctx.fillStyle = '#64748b'
      ctx.font = '22px monospace'
      ctx.fillText(url.length > 52 ? `${url.slice(0, 52)}...` : url, width / 2, 1165)

      const linkEl = document.createElement('a')
      linkEl.href = canvas.toDataURL('image/png')
      linkEl.download = `${safeName}_QR_Poster.png`
      linkEl.click()
      showToast?.('Printable QR Poster PNG downloaded!')
    }
    img.src = qrDataUrl
  }

  const renderQrModal = () => {
    if (!qrLink) return null
    const shareUrl = getShareUrl(qrLink.slug)
    return (
      <div
        onClick={() => setQrLink(null)}
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(15, 23, 42, 0.6)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1200,
          padding: 16,
        }}
      >
        <div
          onClick={e => e.stopPropagation()}
          style={{
            background: '#ffffff',
            borderRadius: 16,
            width: '100%',
            maxWidth: 440,
            padding: 22,
            boxShadow: '0 24px 60px rgba(15, 23, 42, 0.25)',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 7 }}>
                <QrCode size={18} color="#0284c7" />
                <span>Form QR Code</span>
              </h3>
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                {qrLink.name}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setQrLink(null)}
              style={{
                background: '#f8fafc',
                border: '1px solid #cbd5e1',
                borderRadius: 8,
                width: 30,
                height: 30,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                color: '#475569',
              }}
            >
              <X size={15} />
            </button>
          </div>

          {/* Pure White Background Preview Box with Generous Quiet-Zone Gap */}
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 14,
              padding: 24,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              boxShadow: 'inset 0 0 0 1px #f8fafc',
            }}
          >
            {qrGenerating ? (
              <div style={{ padding: '60px 20px', fontSize: 13, color: '#64748b', fontWeight: 600 }}>
                Generating high-resolution QR...
              </div>
            ) : qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR Code for ${qrLink.name}`}
                style={{
                  width: 240,
                  height: 240,
                  display: 'block',
                  background: '#ffffff',
                  borderRadius: 8,
                }}
              />
            ) : null}
            <div
              style={{
                fontSize: 11,
                color: '#475569',
                wordBreak: 'break-all',
                textAlign: 'center',
                background: '#f8fafc',
                padding: '6px 10px',
                borderRadius: 8,
                width: '100%',
                boxSizing: 'border-box',
              }}
            >
              <code>{shareUrl}</code>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                type="button"
                disabled={!qrDataUrl}
                onClick={handleDownloadCleanQr}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  padding: '9px 12px',
                  borderRadius: 8,
                  border: 'none',
                  background: '#0284c7',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: 12,
                  cursor: qrDataUrl ? 'pointer' : 'not-allowed',
                }}
              >
                <Download size={14} /> Clean QR (PNG)
              </button>
              <button
                type="button"
                disabled={!qrDataUrl}
                onClick={handleDownloadPosterQr}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  padding: '9px 12px',
                  borderRadius: 8,
                  border: '1px solid #1b2b6b',
                  background: '#eff6ff',
                  color: '#1b2b6b',
                  fontWeight: 700,
                  fontSize: 12,
                  cursor: qrDataUrl ? 'pointer' : 'not-allowed',
                }}
              >
                <Download size={14} /> QR Poster (PNG)
              </button>
            </div>
            <button
              type="button"
              onClick={e => handleCopy(e, qrLink)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                padding: '8px 12px',
                borderRadius: 8,
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#334155',
                fontWeight: 600,
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              {copiedId === qrLink.id ? <Check size={13} color="#16a34a" /> : <Copy size={13} />}
              {copiedId === qrLink.id ? 'Share Link Copied!' : 'Copy Share Link'}
            </button>
          </div>
        </div>
      </div>
    )
  }

  const handleCreate = async e => {
    e.preventDefault()
    if (!formState.name.trim()) {
      showToast?.('Please enter a Link Name', 'error')
      return
    }
    setCreating(true)
    try {
      const res = await api.createPublicFormLink(formState)
      if (res?.success) {
        showToast?.(`Created public link "${res.link.name}"`)
        setShowCreateModal(false)
        setFormState({
          name: '',
          formType: 'college',
          leadSource: 'College',
          description: '',
          autoRoundRobin: false,
        })
        loadLinks()
      }
    } catch (err) {
      showToast?.(err.message || 'Failed to create public link', 'error')
    } finally {
      setCreating(false)
    }
  }

  const handleToggleActive = async (e, link) => {
    e.stopPropagation()
    try {
      await api.updatePublicFormLink(link.id, { active: !link.active })
      showToast?.(`Link "${link.name}" ${link.active ? 'paused' : 'activated'}`)
      if (selectedLink?.id === link.id) {
        setSelectedLink(prev => (prev ? { ...prev, active: !link.active } : prev))
      }
      loadLinks()
    } catch (err) {
      showToast?.(err.message || 'Failed to update link', 'error')
    }
  }

  const handleToggleAutoRoundRobin = async (e, link) => {
    e.stopPropagation()
    const nextVal = !link.autoRoundRobin
    try {
      await api.updatePublicFormLink(link.id, { autoRoundRobin: nextVal })
      showToast?.(
        `Auto Round-Robin ${nextVal ? 'enabled' : 'disabled'} for "${link.name}"`
      )
      if (selectedLink?.id === link.id) {
        setSelectedLink(prev => (prev ? { ...prev, autoRoundRobin: nextVal } : prev))
      }
      loadLinks()
    } catch (err) {
      showToast?.(err.message || 'Failed to update Auto Round-Robin setting', 'error')
    }
  }

  const handleDelete = async (e, link) => {
    e.stopPropagation()
    if (!window.confirm(`Delete public form link "${link.name}"? Existing submitted leads will remain in the CRM.`)) return
    try {
      await api.deletePublicFormLink(link.id)
      showToast?.(`Deleted "${link.name}"`)
      if (selectedLink?.id === link.id) setSelectedLink(null)
      loadLinks()
    } catch (err) {
      showToast?.(err.message || 'Failed to delete link', 'error')
    }
  }

  const openLinkLeads = async link => {
    setSelectedLink(link)
    setLeadSearch('')
    setAssignFilter('all')
    setSelectedLeadIds([])
    setSelectedRepIds([])
    setSingleRepId('')
    setLeadsLoading(true)
    try {
      const res = await api.getPublicFormLinkLeads(link.id)
      if (res?.success) {
        setLinkLeads(res.leads || [])
        setEligibleReps(res.eligibleReps || [])
        setIsAdminScope(res.isAdmin !== false)
        if (res.link) setSelectedLink(res.link)
      }
    } catch (err) {
      showToast?.(err.message || 'Failed to load applicants', 'error')
    } finally {
      setLeadsLoading(false)
    }
  }

  const refreshSelectedLinkLeads = async () => {
    if (!selectedLink) return
    setLeadsLoading(true)
    try {
      const res = await api.getPublicFormLinkLeads(selectedLink.id)
      if (res?.success) {
        setLinkLeads(res.leads || [])
        setEligibleReps(res.eligibleReps || [])
        setIsAdminScope(res.isAdmin !== false)
        if (res.link) setSelectedLink(res.link)
      }
      loadLinks()
    } catch (err) {
      showToast?.(err.message || 'Failed to refresh applicants', 'error')
    } finally {
      setLeadsLoading(false)
    }
  }

  const toggleLeadSelection = id => {
    setSelectedLeadIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))
  }

  const toggleRepSelection = repId => {
    setSelectedRepIds(prev => (prev.includes(repId) ? prev.filter(x => x !== repId) : [...prev, repId]))
  }

  const handleBulkAssign = async ({ assignAllUnassigned = false } = {}) => {
    if (!selectedLink) return
    if (!assignAllUnassigned && selectedLeadIds.length === 0) {
      showToast?.('Select at least one student lead to assign.', 'error')
      return
    }
    if (assignMode === 'single_rep' && !singleRepId) {
      showToast?.('Please choose a sales advisor.', 'error')
      return
    }
    if (assignMode === 'round_robin_selected' && selectedRepIds.length === 0) {
      showToast?.('Please select at least one sales advisor for Round-Robin.', 'error')
      return
    }

    setAssigning(true)
    try {
      const res = await api.assignPublicFormLeads(selectedLink.id, {
        mode: assignMode,
        leadIds: assignAllUnassigned ? [] : selectedLeadIds,
        assignAllUnassigned,
        repId: assignMode === 'single_rep' ? singleRepId : undefined,
        repIds: assignMode === 'round_robin_selected' ? selectedRepIds : undefined,
      })
      if (res?.success) {
        showToast?.(res.message || 'Leads assigned successfully!')
        setSelectedLeadIds([])
        await refreshSelectedLinkLeads()
      }
    } catch (err) {
      showToast?.(err.message || 'Failed to assign leads', 'error')
    } finally {
      setAssigning(false)
    }
  }

  const handleIndividualRowAssign = async (leadId, targetRepId) => {
    if (!selectedLink || !targetRepId) return
    setRowAssigningId(leadId)
    try {
      const res = await api.assignPublicFormLeads(selectedLink.id, {
        mode: 'single_rep',
        leadIds: [leadId],
        repId: targetRepId,
      })
      if (res?.success) {
        showToast?.(res.message || 'Lead assigned!')
        await refreshSelectedLinkLeads()
      }
    } catch (err) {
      showToast?.(err.message || 'Failed to assign lead', 'error')
    } finally {
      setRowAssigningId(null)
    }
  }

  // Drilldown view: Students who applied via the clicked Link Card
  if (selectedLink) {
    const unassignedTotal = linkLeads.filter(l => l.assignmentStatus === 'UNASSIGNED').length
    const assignedTotal = linkLeads.length - unassignedTotal

    const filteredLeads = linkLeads.filter(l => {
      if (assignFilter === 'unassigned' && l.assignmentStatus !== 'UNASSIGNED') return false
      if (assignFilter === 'assigned' && l.assignmentStatus === 'UNASSIGNED') return false
      if (!leadSearch.trim()) return true
      const q = leadSearch.toLowerCase()
      return (
        String(l.fullName || '').toLowerCase().includes(q) ||
        String(l.phone || '').toLowerCase().includes(q) ||
        String(l.collegeName || '').toLowerCase().includes(q) ||
        String(l.district || l.preferredLocation || '').toLowerCase().includes(q) ||
        String(l.assignedTo?.repName || '').toLowerCase().includes(q)
      )
    })

    const allVisibleSelected =
      filteredLeads.length > 0 && filteredLeads.every(l => selectedLeadIds.includes(l.id))

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Header Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            background: '#fff',
            padding: '16px 20px',
            borderRadius: 12,
            border: '1px solid #e2e8f0',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              type="button"
              onClick={() => setSelectedLink(null)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '7px 12px',
                borderRadius: 8,
                border: '1px solid #cbd5e1',
                background: '#f8fafc',
                color: '#0f172a',
                fontWeight: 600,
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              <ArrowLeft size={15} /> All Links
            </button>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#0f172a' }}>{selectedLink.name}</h2>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: 99,
                    background: selectedLink.formType === 'college' ? '#dbeafe' : '#f3e8ff',
                    color: selectedLink.formType === 'college' ? '#1d4ed8' : '#7e22ce',
                    textTransform: 'uppercase',
                  }}
                >
                  {selectedLink.formType}
                </span>
                <button
                  type="button"
                  onClick={e => handleToggleAutoRoundRobin(e, selectedLink)}
                  title="Toggle automatic Round-Robin for new submissions on this form"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '3px 10px',
                    borderRadius: 99,
                    border: selectedLink.autoRoundRobin ? '1px solid #86efac' : '1px solid #cbd5e1',
                    background: selectedLink.autoRoundRobin ? '#dcfce7' : '#f1f5f9',
                    color: selectedLink.autoRoundRobin ? '#166534' : '#475569',
                    cursor: 'pointer',
                  }}
                >
                  {selectedLink.autoRoundRobin ? <ToggleRight size={15} /> : <ToggleLeft size={15} />}
                  Auto Round-Robin: {selectedLink.autoRoundRobin ? 'ON' : 'OFF'}
                </button>
              </div>
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                Share URL: <code style={{ color: '#0369a1' }}>{getShareUrl(selectedLink.slug)}</code>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={e => handleOpenQrModal(e, selectedLink)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '8px 14px',
                borderRadius: 8,
                border: '1px solid #1b2b6b',
                background: '#ffffff',
                color: '#1b2b6b',
                fontWeight: 700,
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              <QrCode size={14} /> Generate QR
            </button>
            <button
              type="button"
              onClick={e => handleCopy(e, selectedLink)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '8px 14px',
                borderRadius: 8,
                border: '1px solid #0284c7',
                background: '#eff6ff',
                color: '#0369a1',
                fontWeight: 600,
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              {copiedId === selectedLink.id ? <Check size={14} /> : <Copy size={14} />}
              {copiedId === selectedLink.id ? 'Copied!' : 'Copy Share Link'}
            </button>
            <a
              href={getShareUrl(selectedLink.slug)}
              target="_blank"
              rel="noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '8px 14px',
                borderRadius: 8,
                background: '#0f172a',
                color: '#fff',
                fontWeight: 600,
                fontSize: 13,
                textDecoration: 'none',
              }}
            >
              <ExternalLink size={14} /> Open Form
            </a>
          </div>
        </div>

        {/* Assignment Controls Panel (Admin: all reps | Manager: team reps only) */}
        <div
          style={{
            background: '#fff',
            borderRadius: 12,
            border: '1px solid #e2e8f0',
            padding: '16px 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <SlidersHorizontal size={16} color="#1b2b6b" />
              <span style={{ fontWeight: 800, fontSize: 14, color: '#0f172a' }}>Lead Assignment Controls</span>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 99,
                  background: isAdminScope ? '#eff6ff' : '#fef3c7',
                  color: isAdminScope ? '#1d4ed8' : '#92400e',
                }}
              >
                {isAdminScope ? `All Active Advisors (${eligibleReps.length})` : `My Team Only (${eligibleReps.length})`}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              {[
                { id: 'round_robin_all', label: isAdminScope ? 'Auto Round-Robin (All)' : 'Auto Round-Robin (My Team)', Icon: Shuffle },
                { id: 'round_robin_selected', label: 'Round-Robin (Selected Reps)', Icon: Users },
                { id: 'single_rep', label: 'Single Sales Rep', Icon: UserCheck },
              ].map(m => {
                const IconComp = m.Icon
                const active = assignMode === m.id
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setAssignMode(m.id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '6px 12px',
                      borderRadius: 8,
                      fontSize: 12,
                      fontWeight: 700,
                      border: active ? '1.5px solid #1b2b6b' : '1px solid #cbd5e1',
                      background: active ? '#1b2b6b' : '#f8fafc',
                      color: active ? '#fff' : '#334155',
                      cursor: 'pointer',
                    }}
                  >
                    <IconComp size={13} />
                    <span>{m.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Mode-Specific Rep Picker */}
          {assignMode === 'round_robin_selected' && (
            <div style={{ background: '#f8fafc', borderRadius: 8, padding: '10px 12px', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#475569', marginBottom: 8 }}>
                Select Sales Advisors for Round-Robin Distribution ({selectedRepIds.length} selected):
              </div>
              {eligibleReps.length === 0 ? (
                <div style={{ fontSize: 12, color: '#dc2626' }}>No eligible sales advisors available.</div>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {eligibleReps.map(rep => {
                    const checked = selectedRepIds.includes(rep.id)
                    return (
                      <button
                        key={rep.id}
                        type="button"
                        onClick={() => toggleRepSelection(rep.id)}
                        style={{
                          padding: '5px 11px',
                          borderRadius: 99,
                          fontSize: 12,
                          fontWeight: 600,
                          border: checked ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
                          background: checked ? '#e0f2fe' : '#fff',
                          color: checked ? '#0369a1' : '#334155',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                        }}
                      >
                        {checked && <Check size={12} />}
                        <span>{rep.name}</span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {assignMode === 'single_rep' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <label style={{ fontSize: 12, fontWeight: 700, color: '#334155' }}>Target Sales Advisor:</label>
              <select
                value={singleRepId}
                onChange={e => setSingleRepId(e.target.value)}
                style={{
                  padding: '7px 12px',
                  borderRadius: 8,
                  border: '1px solid #cbd5e1',
                  fontSize: 13,
                  minWidth: 230,
                  background: '#fff',
                }}
              >
                <option value="">-- Select Sales Advisor --</option>
                {eligibleReps.map(rep => (
                  <option key={rep.id} value={rep.id}>
                    {rep.name} ({rep.title})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Action Buttons Row */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, paddingTop: 4, borderTop: '1px solid #f1f5f9' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: '#475569' }}>
                <strong>{selectedLeadIds.length}</strong> lead(s) selected • <strong style={{ color: '#d97706' }}>{unassignedTotal}</strong> unassigned
              </span>
              {unassignedTotal > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setSelectedLeadIds(
                      linkLeads.filter(l => l.assignmentStatus === 'UNASSIGNED').map(l => l.id)
                    )
                  }
                  style={{
                    padding: '4px 10px',
                    borderRadius: 6,
                    border: '1px solid #fcd34d',
                    background: '#fffbeb',
                    color: '#92400e',
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Select All Unassigned ({unassignedTotal})
                </button>
              )}
              {selectedLeadIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedLeadIds([])}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 6,
                    border: '1px solid #cbd5e1',
                    background: '#fff',
                    color: '#64748b',
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Clear Selection
                </button>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {unassignedTotal > 0 && (
                <button
                  type="button"
                  disabled={assigning}
                  onClick={() => handleBulkAssign({ assignAllUnassigned: true })}
                  style={{
                    padding: '8px 14px',
                    borderRadius: 8,
                    border: '1px solid #059669',
                    background: '#ecfdf5',
                    color: '#047857',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: assigning ? 'not-allowed' : 'pointer',
                  }}
                >
                  {assigning ? 'Assigning...' : `Assign All Unassigned (${unassignedTotal})`}
                </button>
              )}
              <button
                type="button"
                disabled={assigning || selectedLeadIds.length === 0}
                onClick={() => handleBulkAssign({ assignAllUnassigned: false })}
                style={{
                  padding: '8px 16px',
                  borderRadius: 8,
                  border: 'none',
                  background: selectedLeadIds.length === 0 ? '#cbd5e1' : '#1b2b6b',
                  color: '#fff',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: assigning || selectedLeadIds.length === 0 ? 'not-allowed' : 'pointer',
                }}
              >
                {assigning ? 'Assigning...' : `Assign Selected (${selectedLeadIds.length})`}
              </button>
            </div>
          </div>
        </div>

        {/* Students Table */}
        <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
          <div
            style={{
              padding: '14px 18px',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ fontWeight: 700, fontSize: 14, color: '#0f172a' }}>
                Students Applied ({filteredLeads.length})
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                {[
                  { id: 'all', label: `All (${linkLeads.length})` },
                  { id: 'unassigned', label: `Unassigned (${unassignedTotal})` },
                  { id: 'assigned', label: `Assigned (${assignedTotal})` },
                ].map(f => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setAssignFilter(f.id)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: 99,
                      fontSize: 11,
                      fontWeight: 700,
                      border: 'none',
                      cursor: 'pointer',
                      background: assignFilter === f.id ? '#1b2b6b' : '#f1f5f9',
                      color: assignFilter === f.id ? '#fff' : '#475569',
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ position: 'relative', minWidth: 240 }}>
              <Search size={14} style={{ position: 'absolute', left: 10, top: 10, color: '#94a3b8' }} />
              <input
                type="text"
                value={leadSearch}
                onChange={e => setLeadSearch(e.target.value)}
                placeholder="Search student, phone, college, advisor..."
                style={{
                  width: '100%',
                  padding: '7px 10px 7px 32px',
                  borderRadius: 8,
                  border: '1px solid #cbd5e1',
                  fontSize: 13,
                }}
              />
            </div>
          </div>

          {leadsLoading ? (
            <div style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>Loading applicants...</div>
          ) : filteredLeads.length === 0 ? (
            <div style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>
              {linkLeads.length === 0
                ? 'No students have applied via this link yet. Share the link to start collecting leads.'
                : 'No applicants match the current filter/search.'}
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                    <th style={{ padding: '10px 12px', width: 34 }}>
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={e => {
                          if (e.target.checked) {
                            setSelectedLeadIds(Array.from(new Set([...selectedLeadIds, ...filteredLeads.map(l => l.id)])))
                          } else {
                            const visibleSet = new Set(filteredLeads.map(l => l.id))
                            setSelectedLeadIds(selectedLeadIds.filter(id => !visibleSet.has(id)))
                          }
                        }}
                      />
                    </th>
                    <th style={{ padding: '10px 14px' }}>Student</th>
                    <th style={{ padding: '10px 14px' }}>Phone / Email</th>
                    {selectedLink.formType === 'college' && <th style={{ padding: '10px 14px' }}>College & Age</th>}
                    <th style={{ padding: '10px 14px' }}>Location</th>
                    <th style={{ padding: '10px 14px' }}>Course</th>
                    <th style={{ padding: '10px 14px' }}>Assigned Advisor / Individual Assign</th>
                    <th style={{ padding: '10px 14px' }}>Stage</th>
                    <th style={{ padding: '10px 14px' }}>Applied On</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLeads.map(l => {
                    const isSelected = selectedLeadIds.includes(l.id)
                    const currentRepId = l.assignedTo?.repId ? String(l.assignedTo.repId) : ''
                    return (
                      <tr
                        key={l.id}
                        style={{
                          borderBottom: '1px solid #f1f5f9',
                          background: isSelected ? '#f0f9ff' : 'transparent',
                        }}
                      >
                        <td style={{ padding: '10px 12px' }}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleLeadSelection(l.id)}
                          />
                        </td>
                        <td style={{ padding: '10px 14px', fontWeight: 600, color: '#0f172a' }}>{l.fullName}</td>
                        <td style={{ padding: '10px 14px' }}>
                          <div style={{ fontWeight: 600 }}>{l.phone}</div>
                          {l.email && <div style={{ fontSize: 11, color: '#64748b' }}>{l.email}</div>}
                        </td>
                        {selectedLink.formType === 'college' && (
                          <td style={{ padding: '10px 14px' }}>
                            <div style={{ fontWeight: 500 }}>{l.collegeName || '—'}</div>
                            {l.age && <div style={{ fontSize: 11, color: '#64748b' }}>Age: {l.age}</div>}
                          </td>
                        )}
                        <td style={{ padding: '10px 14px' }}>{l.district || l.preferredLocation || '—'}</td>
                        <td style={{ padding: '10px 14px' }}>{l.courseProgram || '—'}</td>
                        <td style={{ padding: '10px 14px' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            {l.assignedTo?.repName ? (
                              <span style={{ fontWeight: 700, color: '#0369a1', fontSize: 12 }}>{l.assignedTo.repName}</span>
                            ) : (
                              <span style={{ color: '#d97706', fontWeight: 700, fontSize: 12 }}>Unassigned Pool</span>
                            )}
                            <select
                              value={eligibleReps.some(r => r.id === currentRepId) ? currentRepId : ''}
                              disabled={rowAssigningId === l.id || eligibleReps.length === 0}
                              onChange={e => handleIndividualRowAssign(l.id, e.target.value)}
                              style={{
                                padding: '4px 8px',
                                borderRadius: 6,
                                border: '1px solid #cbd5e1',
                                fontSize: 11,
                                background: '#f8fafc',
                                color: '#334155',
                                maxWidth: 180,
                              }}
                            >
                              <option value="">
                                {rowAssigningId === l.id ? 'Assigning...' : l.assignedTo?.repName ? 'Reassign advisor...' : 'Assign individually...'}
                              </option>
                              {eligibleReps.map(rep => (
                                <option key={rep.id} value={rep.id}>
                                  {rep.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        </td>
                        <td style={{ padding: '10px 14px' }}>
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              padding: '3px 8px',
                              borderRadius: 6,
                              background: l.leadStatus === 'NEW LEAD' ? '#eff6ff' : '#f1f5f9',
                              color: l.leadStatus === 'NEW LEAD' ? '#1d4ed8' : '#334155',
                            }}
                          >
                            {l.leadStatus || 'NEW LEAD'}
                          </span>
                        </td>
                        <td style={{ padding: '10px 14px', fontSize: 12, color: '#64748b' }}>
                          {new Date(l.createdTime || l.createdAt).toLocaleString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
        {renderQrModal()}
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          background: '#fff',
          padding: '18px 20px',
          borderRadius: 12,
          border: '1px solid #e2e8f0',
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 19, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Link2 size={20} color="#0284c7" /> Shareable Public Form Links
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
            Create College or General inquiry links. College forms have Auto Round-Robin OFF by default so you can review and assign applicants via Round-Robin, Selected Reps, or Individually.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            onClick={loadLinks}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '9px 14px',
              borderRadius: 8,
              border: '1px solid #cbd5e1',
              background: '#fff',
              color: '#334155',
              fontWeight: 600,
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            <RefreshCw size={14} /> Refresh
          </button>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '9px 16px',
              borderRadius: 8,
              border: 'none',
              background: '#0284c7',
              color: '#fff',
              fontWeight: 700,
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            <Plus size={15} /> Create Public Link
          </button>
        </div>
      </div>

      {loading ? (
        <div style={{ padding: 48, textAlign: 'center', color: '#64748b', background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0' }}>
          Loading public links...
        </div>
      ) : links.length === 0 ? (
        <div style={{ padding: 48, textAlign: 'center', color: '#64748b', background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0' }}>
          <Link2 size={36} color="#94a3b8" style={{ marginBottom: 10 }} />
          <div style={{ fontWeight: 700, fontSize: 15, color: '#0f172a', marginBottom: 4 }}>No public form links created yet</div>
          <div style={{ fontSize: 13, marginBottom: 16 }}>
            Create a College or General form link to share with students via WhatsApp, QR code, or social media.
          </div>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '9px 16px',
              borderRadius: 8,
              border: 'none',
              background: '#0284c7',
              color: '#fff',
              fontWeight: 700,
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            <Plus size={15} /> Create Your First Link
          </button>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
            gap: 16,
          }}
        >
          {links.map(link => {
            const isCollege = link.formType === 'college'
            return (
              <div
                key={link.id}
                onClick={() => openLinkLeads(link)}
                style={{
                  background: '#fff',
                  borderRadius: 12,
                  border: '1px solid #e2e8f0',
                  padding: 18,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  boxShadow: '0 1px 3px rgba(15,23,42,0.05)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 10,
                        background: isCollege ? '#eff6ff' : '#f3e8ff',
                        color: isCollege ? '#1d4ed8' : '#7e22ce',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {isCollege ? <GraduationCap size={20} /> : <FileText size={20} />}
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 15, color: '#0f172a' }}>{link.name}</div>
                      <div style={{ display: 'flex', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 700,
                            padding: '2px 7px',
                            borderRadius: 99,
                            background: isCollege ? '#dbeafe' : '#f3e8ff',
                            color: isCollege ? '#1d4ed8' : '#7e22ce',
                            textTransform: 'uppercase',
                          }}
                        >
                          {link.formType}
                        </span>
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 700,
                            padding: '2px 7px',
                            borderRadius: 99,
                            background: '#f1f5f9',
                            color: '#334155',
                          }}
                        >
                          Source: {link.leadSource || 'College'}
                        </span>
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 700,
                            padding: '2px 7px',
                            borderRadius: 99,
                            background: link.active ? '#dcfce7' : '#fee2e2',
                            color: link.active ? '#166534' : '#991b1b',
                          }}
                        >
                          {link.active ? 'Active' : 'Paused'}
                        </span>
                        <button
                          type="button"
                          onClick={e => handleToggleAutoRoundRobin(e, link)}
                          title="Click to toggle Auto Round-Robin for new submissions"
                          style={{
                            fontSize: 10,
                            fontWeight: 700,
                            padding: '2px 7px',
                            borderRadius: 99,
                            border: 'none',
                            cursor: 'pointer',
                            background: link.autoRoundRobin ? '#dcfce7' : '#fef3c7',
                            color: link.autoRoundRobin ? '#166534' : '#92400e',
                          }}
                        >
                          Auto RR: {link.autoRoundRobin ? 'ON' : 'OFF'}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      type="button"
                      title={link.active ? 'Pause link' : 'Activate link'}
                      onClick={e => handleToggleActive(e, link)}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        cursor: 'pointer',
                        color: link.active ? '#16a34a' : '#94a3b8',
                        padding: 4,
                      }}
                    >
                      {link.active ? <ToggleRight size={20} /> : <ToggleLeft size={20} />}
                    </button>
                    <button
                      type="button"
                      title="Delete link"
                      onClick={e => handleDelete(e, link)}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        cursor: 'pointer',
                        color: '#ef4444',
                        padding: 4,
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                {link.description && (
                  <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.4 }}>{link.description}</div>
                )}

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: 8,
                    background: '#f8fafc',
                    padding: '10px 12px',
                    borderRadius: 8,
                    border: '1px solid #f1f5f9',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 10, color: '#64748b', fontWeight: 600 }}>APPLIED</div>
                    <div style={{ fontSize: 17, fontWeight: 800, color: '#0f172a' }}>{link.submissionsCount || 0}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 10, color: '#64748b', fontWeight: 600 }}>UNASSIGNED</div>
                    <div style={{ fontSize: 17, fontWeight: 800, color: (link.unassignedCount || 0) > 0 ? '#d97706' : '#0284c7' }}>
                      {link.unassignedCount || 0}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 10, color: '#64748b', fontWeight: 600 }}>CONVERTED</div>
                    <div style={{ fontSize: 17, fontWeight: 800, color: '#16a34a' }}>{link.convertedCount || 0}</div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, paddingTop: 4 }}>
                  <button
                    type="button"
                    onClick={e => handleCopy(e, link)}
                    style={{
                      flex: 1,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      padding: '8px 8px',
                      borderRadius: 8,
                      border: '1px solid #cbd5e1',
                      background: '#fff',
                      color: '#0f172a',
                      fontWeight: 600,
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    {copiedId === link.id ? <Check size={13} color="#16a34a" /> : <Copy size={13} />}
                    {copiedId === link.id ? 'Copied' : 'Copy Link'}
                  </button>
                  <button
                    type="button"
                    onClick={e => handleOpenQrModal(e, link)}
                    title="Generate downloadable QR code on white background"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: '1px solid #0284c7',
                      background: '#eff6ff',
                      color: '#0369a1',
                      fontWeight: 700,
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    <QrCode size={13} /> QR
                  </button>
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation()
                      openLinkLeads(link)
                    }}
                    style={{
                      flex: 1,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      padding: '8px 8px',
                      borderRadius: 8,
                      border: 'none',
                      background: '#0f172a',
                      color: '#fff',
                      fontWeight: 600,
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    <Users size={13} /> View &amp; Assign
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Create Link Modal */}
      {showCreateModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15,23,42,0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: 16,
          }}
        >
          <div style={{ background: '#fff', borderRadius: 14, width: '100%', maxWidth: 460, padding: 22, boxShadow: '0 20px 50px rgba(0,0,0,0.2)' }}>
            <h3 style={{ margin: '0 0 14px', fontSize: 17, fontWeight: 800, color: '#0f172a' }}>Create Shareable Public Form Link</h3>
            <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 5 }}>
                  Link Name *
                </label>
                <input
                  type="text"
                  required
                  value={formState.name}
                  onChange={e => setFormState(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g., St. Teresa College Drive 2026 or General Inquiry"
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 5 }}>
                  Form Type *
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <button
                    type="button"
                    onClick={() =>
                      setFormState(prev => ({
                        ...prev,
                        formType: 'college',
                        leadSource: 'College',
                        autoRoundRobin: false,
                      }))
                    }
                    style={{
                      padding: '10px 12px',
                      borderRadius: 8,
                      border: formState.formType === 'college' ? '2px solid #0284c7' : '1px solid #cbd5e1',
                      background: formState.formType === 'college' ? '#eff6ff' : '#fff',
                      color: '#0f172a',
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <div>College Form</div>
                    <div style={{ fontSize: 11, fontWeight: 400, color: '#64748b', marginTop: 2 }}>
                      Age, College, Location &amp; Course
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setFormState(prev => ({
                        ...prev,
                        formType: 'general',
                        leadSource: prev.leadSource === 'College' ? 'Workshop' : prev.leadSource,
                        autoRoundRobin: true,
                      }))
                    }
                    style={{
                      padding: '10px 12px',
                      borderRadius: 8,
                      border: formState.formType === 'general' ? '2px solid #7e22ce' : '1px solid #cbd5e1',
                      background: formState.formType === 'general' ? '#faf5ff' : '#fff',
                      color: '#0f172a',
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <div>General Form</div>
                    <div style={{ fontSize: 11, fontWeight: 400, color: '#64748b', marginTop: 2 }}>
                      Standard inquiry &amp; location
                    </div>
                  </button>
                </div>
              </div>

              {/* Automatic Round-Robin Toggle Setting (OFF by default for College forms) */}
              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '10px 12px',
                  borderRadius: 8,
                  border: formState.autoRoundRobin ? '1px solid #86efac' : '1px solid #e2e8f0',
                  background: formState.autoRoundRobin ? '#f0fdf4' : '#f8fafc',
                  cursor: 'pointer',
                }}
              >
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#0f172a' }}>
                    Automatic Round-Robin Assignment
                  </div>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                    {formState.autoRoundRobin
                      ? 'ON: New submissions auto-assign immediately via Round-Robin.'
                      : 'OFF (Default for College): New submissions stay unassigned in this form list until you assign them.'}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(formState.autoRoundRobin)}
                  onChange={e => setFormState(prev => ({ ...prev, autoRoundRobin: e.target.checked }))}
                  style={{ width: 16, height: 16, marginTop: 2, cursor: 'pointer' }}
                />
              </label>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 5 }}>
                  Lead Source Tag *
                </label>
                <select
                  value={formState.leadSource}
                  onChange={e => setFormState(prev => ({ ...prev, leadSource: e.target.value }))}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                >
                  {leadSources.map(s => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 5 }}>
                  Description (shown to students on the form)
                </label>
                <textarea
                  rows={2}
                  value={formState.description}
                  onChange={e => setFormState(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Optional welcome message or event details..."
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  style={{
                    padding: '9px 16px',
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                    background: '#fff',
                    color: '#334155',
                    fontWeight: 600,
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  style={{
                    padding: '9px 18px',
                    borderRadius: 8,
                    border: 'none',
                    background: '#0284c7',
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  {creating ? 'Creating...' : 'Create Link'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {renderQrModal()}
    </div>
  )
}
