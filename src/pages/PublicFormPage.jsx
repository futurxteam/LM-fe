import React, { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { CheckCircle2, AlertCircle, Send } from 'lucide-react'
import { api } from '../api'

const inputStyle = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '10px 12px',
  borderRadius: 8,
  border: '1px solid #cbd5e1',
  fontSize: 14,
  color: '#0f172a',
  background: '#ffffff',
  outline: 'none',
}

const labelStyle = {
  display: 'block',
  fontSize: 12,
  fontWeight: 600,
  color: '#334155',
  marginBottom: 5,
}

export default function PublicFormPage() {
  const { slug } = useParams()
  const [formMeta, setFormMeta] = useState(null)
  const [programs, setPrograms] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submittedMsg, setSubmittedMsg] = useState('')

  const [values, setValues] = useState({
    fullName: '',
    phone: '',
    email: '',
    age: '',
    collegeName: '',
    district: '',
    state: 'Kerala',
    qualification: 'College Student',
    courseProgram: '',
    courseVariant: '',
    notes: '',
  })

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const res = await api.getPublicFormBySlug(slug)
        if (active && res?.success) {
          setFormMeta(res.form)
          const loadedProgs = Array.isArray(res.programs) ? res.programs : []
          setPrograms(loadedProgs)
          if (loadedProgs[0]?.name) {
            const firstVars = Array.isArray(loadedProgs[0].variants) ? loadedProgs[0].variants.filter(Boolean) : []
            setValues(prev => ({
              ...prev,
              courseProgram: loadedProgs[0].name,
              courseVariant: firstVars[0] || '',
            }))
          }
        }
      } catch (err) {
        if (active) setError(err.message || 'This application form is unavailable.')
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [slug])

  const handleSubmit = async e => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const res = await api.submitPublicForm(slug, values)
      if (res?.success) {
        setSubmittedMsg(res.message || 'Application submitted successfully!')
      }
    } catch (err) {
      setError(err.message || 'Could not submit application.')
    } finally {
      setSubmitting(false)
    }
  }

  const pageShellStyle = {
    position: 'fixed',
    inset: 0,
    overflowY: 'auto',
    WebkitOverflowScrolling: 'touch',
    background: '#f8fafc',
    padding: '24px 14px 48px',
  }

  if (loading) {
    return (
      <div style={{ ...pageShellStyle, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ color: '#475569', fontSize: 14, fontWeight: 600 }}>Loading form...</div>
      </div>
    )
  }

  if (!formMeta) {
    return (
      <div style={{ ...pageShellStyle, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div
          style={{
            background: '#fff',
            borderRadius: 12,
            border: '1px solid #e2e8f0',
            padding: 28,
            maxWidth: 400,
            width: '100%',
            textAlign: 'center',
          }}
        >
          <AlertCircle size={36} color="#ef4444" style={{ marginBottom: 10 }} />
          <h2 style={{ margin: '0 0 6px', fontSize: 18, color: '#0f172a' }}>Form Not Found</h2>
          <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>{error || 'Please check the link and try again.'}</p>
        </div>
      </div>
    )
  }

  const isCollege = formMeta.formType === 'college'

  return (
    <div style={pageShellStyle}>
      <div
        style={{
          background: '#ffffff',
          borderRadius: 12,
          border: '1px solid #e2e8f0',
          maxWidth: 480,
          width: '100%',
          margin: '0 auto',
          boxShadow: '0 4px 16px rgba(15, 23, 42, 0.05)',
          overflow: 'hidden',
        }}
      >
        {/* Simple Clean Header */}
        <div style={{ padding: '20px 22px 16px', borderBottom: '1px solid #f1f5f9' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#0284c7', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
            Futureace Healthcare Academy
          </div>
          <h1 style={{ margin: '4px 0 0', fontSize: 20, fontWeight: 700, color: '#0f172a' }}>{formMeta.name}</h1>
          {formMeta.description && (
            <p style={{ margin: '6px 0 0', fontSize: 13, color: '#64748b', lineHeight: 1.45 }}>{formMeta.description}</p>
          )}
        </div>

        <div style={{ padding: '20px 22px 24px' }}>
          {!formMeta.active ? (
            <div style={{ textAlign: 'center', padding: '24px 0', color: '#64748b' }}>
              <AlertCircle size={34} color="#f59e0b" style={{ marginBottom: 8 }} />
              <div style={{ fontWeight: 700, fontSize: 15, color: '#0f172a' }}>This form is currently closed</div>
              <div style={{ fontSize: 13, marginTop: 4 }}>Please contact Futureace Healthcare Academy admissions for help.</div>
            </div>
          ) : submittedMsg ? (
            <div style={{ textAlign: 'center', padding: '24px 0' }}>
              <CheckCircle2 size={44} color="#16a34a" style={{ marginBottom: 10 }} />
              <h2 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 700, color: '#0f172a' }}>Application Submitted</h2>
              <p style={{ margin: 0, color: '#475569', fontSize: 14, lineHeight: 1.5 }}>{submittedMsg}</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {error && (
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: '#fef2f2',
                    border: '1px solid #fecaca',
                    color: '#b91c1c',
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  {error}
                </div>
              )}

              <div>
                <label style={labelStyle}>Full Name *</label>
                <input
                  type="text"
                  required
                  value={values.fullName}
                  onChange={e => setValues(p => ({ ...p, fullName: e.target.value }))}
                  placeholder="Enter your full name"
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={values.phone}
                  onChange={e => setValues(p => ({ ...p, phone: e.target.value }))}
                  placeholder="10-digit mobile number"
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>Email</label>
                <input
                  type="email"
                  value={values.email}
                  onChange={e => setValues(p => ({ ...p, email: e.target.value }))}
                  placeholder="you@example.com"
                  style={inputStyle}
                />
              </div>

              {isCollege && (
                <>
                  <div>
                    <label style={labelStyle}>College Name *</label>
                    <input
                      type="text"
                      required
                      value={values.collegeName}
                      onChange={e => setValues(p => ({ ...p, collegeName: e.target.value }))}
                      placeholder="Enter your college / institution"
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Age *</label>
                    <input
                      type="number"
                      required
                      min={15}
                      max={65}
                      value={values.age}
                      onChange={e => setValues(p => ({ ...p, age: e.target.value }))}
                      placeholder="e.g. 21"
                      style={inputStyle}
                    />
                  </div>
                </>
              )}

              <div>
                <label style={labelStyle}>Location / District {isCollege ? '*' : ''}</label>
                <input
                  type="text"
                  required={isCollege}
                  value={values.district}
                  onChange={e => setValues(p => ({ ...p, district: e.target.value }))}
                  placeholder="e.g. Ernakulam, Kozhikode"
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>State</label>
                <input
                  type="text"
                  value={values.state}
                  onChange={e => setValues(p => ({ ...p, state: e.target.value }))}
                  placeholder="Kerala"
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>Course Interested In</label>
                <select
                  value={values.courseProgram}
                  onChange={e => {
                    const nextProg = e.target.value
                    const found = programs.find(p => p.name === nextProg)
                    const nextVars = Array.isArray(found?.variants) ? found.variants.filter(Boolean) : []
                    setValues(p => ({
                      ...p,
                      courseProgram: nextProg,
                      courseVariant: nextVars[0] || '',
                    }))
                  }}
                  style={inputStyle}
                >
                  {programs.length === 0 ? (
                    <option value="">No courses available</option>
                  ) : (
                    programs.map(p => (
                      <option key={p.id || p.name} value={p.name}>
                        {p.name}
                      </option>
                    ))
                  )}
                </select>
              </div>

              {(() => {
                const selectedProg = programs.find(p => p.name === values.courseProgram)
                const pubVariants = Array.isArray(selectedProg?.variants) ? selectedProg.variants.filter(Boolean) : []
                if (pubVariants.length === 0) return null
                return (
                  <div>
                    <label style={labelStyle}>Course Variant</label>
                    <select
                      value={values.courseVariant}
                      onChange={e => setValues(p => ({ ...p, courseVariant: e.target.value }))}
                      style={inputStyle}
                    >
                      {pubVariants.map(v => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                )
              })()}

              <div>
                <label style={labelStyle}>Any Questions / Notes (Optional)</label>
                <textarea
                  rows={2}
                  value={values.notes}
                  onChange={e => setValues(p => ({ ...p, notes: e.target.value }))}
                  placeholder="Preferred batch timing or query..."
                  style={{ ...inputStyle, resize: 'vertical' }}
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                style={{
                  marginTop: 4,
                  width: '100%',
                  padding: '12px 16px',
                  borderRadius: 8,
                  border: 'none',
                  background: '#0284c7',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: 14,
                  cursor: submitting ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                <Send size={15} />
                {submitting ? 'Submitting...' : 'Submit Application'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
