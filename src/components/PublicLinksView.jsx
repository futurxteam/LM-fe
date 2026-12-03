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
} from 'lucide-react'
import { api } from '../api'

export default function PublicLinksView({ crmMeta, showToast }) {
  const [links, setLinks] = useState([])
  const [loading, setLoading] = useState(true)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [copiedId, setCopiedId] = useState(null)

  // Selected card drilldown
  const [selectedLink, setSelectedLink] = useState(null)
  const [linkLeads, setLinkLeads] = useState([])
  const [leadsLoading, setLeadsLoading] = useState(false)
  const [leadSearch, setLeadSearch] = useState('')

  // Create form state
  const [formState, setFormState] = useState({
    name: '',
    formType: 'college',
    leadSource: 'College',
    description: '',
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
        setFormState({ name: '', formType: 'college', leadSource: 'College', description: '' })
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
      loadLinks()
    } catch (err) {
      showToast?.(err.message || 'Failed to update link', 'error')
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
    setLeadsLoading(true)
    try {
      const res = await api.getPublicFormLinkLeads(link.id)
      if (res?.success) {
        setLinkLeads(res.leads || [])
      }
    } catch (err) {
      showToast?.(err.message || 'Failed to load applicants', 'error')
    } finally {
      setLeadsLoading(false)
    }
  }

  // Drilldown view: Students who applied via the clicked Link Card
  if (selectedLink) {
    const filteredLeads = linkLeads.filter(l => {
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

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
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
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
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
              </div>
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                Share URL: <code style={{ color: '#0369a1' }}>{getShareUrl(selectedLink.slug)}</code>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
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
            <div style={{ fontWeight: 700, fontSize: 14, color: '#0f172a' }}>
              Students Applied ({filteredLeads.length})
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
              No students have applied via this link yet. Share the link to start receiving leads automatically into Round-Robin!
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                    <th style={{ padding: '10px 14px' }}>Student</th>
                    <th style={{ padding: '10px 14px' }}>Phone / Email</th>
                    {selectedLink.formType === 'college' && <th style={{ padding: '10px 14px' }}>College & Age</th>}
                    <th style={{ padding: '10px 14px' }}>Location</th>
                    <th style={{ padding: '10px 14px' }}>Course</th>
                    <th style={{ padding: '10px 14px' }}>Assigned Advisor</th>
                    <th style={{ padding: '10px 14px' }}>Stage</th>
                    <th style={{ padding: '10px 14px' }}>Applied On</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLeads.map(l => (
                    <tr key={l.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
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
                        {l.assignedTo?.repName ? (
                          <span style={{ fontWeight: 600, color: '#0369a1' }}>{l.assignedTo.repName}</span>
                        ) : (
                          <span style={{ color: '#d97706', fontWeight: 600 }}>System Pool</span>
                        )}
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
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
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
            Create College or General inquiry links. Submissions automatically deduplicate by phone and enter Round-Robin assignment. Click any card to view students who applied.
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
            gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))',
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
                    <div style={{ fontSize: 10, color: '#64748b', fontWeight: 600 }}>NEW</div>
                    <div style={{ fontSize: 17, fontWeight: 800, color: '#0284c7' }}>{link.newLeadsCount || 0}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 10, color: '#64748b', fontWeight: 600 }}>CONVERTED</div>
                    <div style={{ fontSize: 17, fontWeight: 800, color: '#16a34a' }}>{link.convertedCount || 0}</div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 4 }}>
                  <button
                    type="button"
                    onClick={e => handleCopy(e, link)}
                    style={{
                      flex: 1,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      padding: '8px 10px',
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
                    {copiedId === link.id ? 'Copied URL' : 'Copy Link'}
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
                      gap: 6,
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: 'none',
                      background: '#0f172a',
                      color: '#fff',
                      fontWeight: 600,
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    <Users size={13} /> View Students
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
                    onClick={() => setFormState(prev => ({ ...prev, formType: 'college', leadSource: 'College' }))}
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
                      Age, College, Location & Course
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormState(prev => ({ ...prev, formType: 'general', leadSource: prev.leadSource === 'College' ? 'Workshop' : prev.leadSource }))}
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
                      Standard inquiry & location
                    </div>
                  </button>
                </div>
              </div>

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
    </div>
  )
}

