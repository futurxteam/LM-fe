import React, { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { CheckCircle2, AlertCircle, GraduationCap, FileText, Send } from 'lucide-react'
import { api } from '../api'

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
    courseProgram: 'Healthcare Management',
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
          setPrograms(res.programs || [])
          if (res.programs?.[0]?.name) {
            setValues(prev => ({ ...prev, courseProgram: res.programs[0].name }))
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

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f1f5f9' }}>
        <div style={{ color: '#475569', fontWeight: 600 }}>Loading application form...</div>
      </div>
    )
  }

  if (!formMeta) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f1f5f9', padding: 16 }}>
        <div style={{ background: '#fff', borderRadius: 16, padding: 32, maxWidth: 440, textAlign: 'center', boxShadow: '0 10px 30px rgba(15,23,42,0.08)' }}>
          <AlertCircle size={40} color="#ef4444" style={{ marginBottom: 12 }} />
          <h2 style={{ margin: '0 0 8px', color: '#0f172a' }}>Form Not Found</h2>
          <p style={{ margin: 0, color: '#64748b', fontSize: 14 }}>{error || 'Please check the link and try again.'}</p>
        </div>
      </div>
    )
  }

  const isCollege = formMeta.formType === 'college'

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #0f172a 0%, #1e3a5f 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 16px',
      }}
    >
      <div
        style={{
          background: '#fff',
          borderRadius: 16,
          width: '100%',
          maxWidth: 540,
          overflow: 'hidden',
          boxShadow: '0 24px 60px rgba(0,0,0,0.28)',
        }}
      >
        <div
          style={{
            background: 'linear-gradient(135deg, #0284c7, #0369a1)',
            padding: '24px 26px',
            color: '#fff',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            {isCollege ? <GraduationCap size={22} /> : <FileText size={22} />}
            <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', opacity: 0.9 }}>
              Futureace Healthcare Academy
            </span>
          </div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>{formMeta.name}</h1>
          {formMeta.description && (
            <p style={{ margin: '6px 0 0', fontSize: 13, opacity: 0.92, lineHeight: 1.45 }}>{formMeta.description}</p>
          )}
        </div>

        <div style={{ padding: 26 }}>
          {!formMeta.active ? (
            <div style={{ textAlign: 'center', padding: '24px 0', color: '#64748b' }}>
              <AlertCircle size={36} color="#f59e0b" style={{ marginBottom: 10 }} />
              <div style={{ fontWeight: 700, fontSize: 16, color: '#0f172a' }}>This form is currently closed</div>
              <div style={{ fontSize: 13, marginTop: 4 }}>Please contact Futureace Healthcare Academy admissions for assistance.</div>
            </div>
          ) : submittedMsg ? (
            <div style={{ textAlign: 'center', padding: '24px 0' }}>
              <CheckCircle2 size={48} color="#16a34a" style={{ marginBottom: 12 }} />
              <h2 style={{ margin: '0 0 8px', fontSize: 20, fontWeight: 800, color: '#0f172a' }}>Application Received!</h2>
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
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={values.fullName}
                  onChange={e => setValues(p => ({ ...p, fullName: e.target.value }))}
                  placeholder="Enter your full name"
                  style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 14 }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={values.phone}
                    onChange={e => setValues(p => ({ ...p, phone: e.target.value }))}
                    placeholder="10-digit mobile number"
                    style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 14 }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                    Email
                  </label>
                  <input
                    type="email"
                    value={values.email}
                    onChange={e => setValues(p => ({ ...p, email: e.target.value }))}
                    placeholder="you@example.com"
                    style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 14 }}
                  />
                </div>
              </div>

              {isCollege && (
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                      College Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={values.collegeName}
                      onChange={e => setValues(p => ({ ...p, collegeName: e.target.value }))}
                      placeholder="Enter your college / institution"
                      style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 14 }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                      Age *
                    </label>
                    <input
                      type="number"
                      required
                      min={15}
                      max={65}
                      value={values.age}
                      onChange={e => setValues(p => ({ ...p, age: e.target.value }))}
                      placeholder="e.g. 21"
                      style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 14 }}
                    />
                  </div>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                    Location / District {isCollege ? '*' : ''}
                  </label>
                  <input
                    type="text"
                    required={isCollege}
                    value={values.district}
                    onChange={e => setValues(p => ({ ...p, district: e.target.value }))}
                    placeholder="e.g. Ernakulam, Kozhikode"
                    style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 14 }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                    State
                  </label>
                  <input
                    type="text"
                    value={values.state}
                    onChange={e => setValues(p => ({ ...p, state: e.target.value }))}
                    placeholder="Kerala"
                    style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 14 }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                  Course Interested In
                </label>
                <select
                  value={values.courseProgram}
                  onChange={e => setValues(p => ({ ...p, courseProgram: e.target.value }))}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 14 }}
                >
                  {(programs.length > 0
                    ? programs
                    : [{ id: 'hm', name: 'Healthcare Management' }, { id: 'gda', name: 'General Duty Assistant' }]
                  ).map(p => (
                    <option key={p.id || p.name} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 4 }}>
                  Any Questions / Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={values.notes}
                  onChange={e => setValues(p => ({ ...p, notes: e.target.value }))}
                  placeholder="Preferred batch timing or query..."
                  style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 14 }}
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                style={{
                  marginTop: 6,
                  width: '100%',
                  padding: '12px 16px',
                  borderRadius: 10,
                  border: 'none',
                  background: '#0284c7',
                  color: '#fff',
                  fontWeight: 700,
                  fontSize: 15,
                  cursor: submitting ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                <Send size={16} />
                {submitting ? 'Submitting...' : 'Submit Application'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

