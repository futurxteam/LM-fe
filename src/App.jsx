import React, { useState, useEffect } from 'react'
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom'
import Login from './Login'
import AdminDashboard from './admin/AdminDashboard'
import SalesDashboard from './sales/SalesDashboard'
import MarketingDashboard from './marketing/MarketingDashboard'
import PublicFormPage from './pages/PublicFormPage'
import { api } from './api'
import { initPushNotifications, unregisterPushNotifications } from './services/pushNotifications'

const ADMISSIONS_HOST = 'admissions.futureaceacademy.com'
const MAIN_WEBSITE_URL = 'https://www.futureaceacademy.com'

function ExternalRedirect({ to }) {
  useEffect(() => {
    window.location.replace(to)
  }, [to])
  return null
}

export default function App() {
  const [user, setUser] = useState(null)
  const [initialCheck, setInitialCheck] = useState(true)
  const navigate = useNavigate()
  const location = useLocation()
  const isAdmissionsHost =
    typeof window !== 'undefined' && window.location.hostname.toLowerCase() === ADMISSIONS_HOST

  useEffect(() => {
    let active = true

    const verifySession = async () => {
      const token = localStorage.getItem('leadpulse_token')
      if (!token) {
        localStorage.removeItem('leadpulse_user')
        if (active) {
          setUser(null)
          setInitialCheck(false)
        }
        return
      }

      try {
        const res = await api.getMe()
        if (active && res && res.success && res.user) {
          localStorage.setItem('leadpulse_user', JSON.stringify(res.user))
          setUser(res.user)
        } else {
          localStorage.removeItem('leadpulse_token')
          localStorage.removeItem('leadpulse_user')
          if (active) setUser(null)
        }
      } catch (err) {
        localStorage.removeItem('leadpulse_token')
        localStorage.removeItem('leadpulse_user')
        if (active) setUser(null)
      } finally {
        if (active) setInitialCheck(false)
      }
    }

    verifySession()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (user) {
      initPushNotifications(route => navigate(route))
    }
  }, [user, navigate])

  const handleLoginSuccess = (authenticatedUser) => {
    setUser(authenticatedUser)
    navigate('/dashboard', { replace: true })
  }

  const handleLogout = () => {
    unregisterPushNotifications()
    localStorage.removeItem('leadpulse_token')
    localStorage.removeItem('leadpulse_user')
    setUser(null)
    navigate('/login', { replace: true })
  }

  // Dedicated Admissions Subdomain: only serve public forms; root & all other paths redirect to main website
  if (isAdmissionsHost) {
    return (
      <Routes>
        <Route path="/form/:slug" element={<PublicFormPage />} />
        <Route path="*" element={<ExternalRedirect to={MAIN_WEBSITE_URL} />} />
      </Routes>
    )
  }

  // Public student application form route (accessible with or without login)
  if (location.pathname.startsWith('/form/')) {
    return (
      <Routes>
        <Route path="/form/:slug" element={<PublicFormPage />} />
      </Routes>
    )
  }

  if (initialCheck) {
    return (
      <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', background: '#0b1120' }}>
        <div className="data-loader-spinner" style={{ width: 40, height: 40 }} />
      </div>
    )
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login onLoginSuccess={handleLoginSuccess} />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  }

  if (user.role === 'admin') {
    return (
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/login" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<AdminDashboard user={user} onLogout={handleLogout} onUserUpdated={setUser} />} />
        <Route path="/pool" element={<AdminDashboard user={user} onLogout={handleLogout} onUserUpdated={setUser} />} />
        <Route path="/leads" element={<AdminDashboard user={user} onLogout={handleLogout} onUserUpdated={setUser} />} />
        <Route path="/all-leads" element={<Navigate to="/leads" replace />} />
        <Route path="/reports" element={<AdminDashboard user={user} onLogout={handleLogout} onUserUpdated={setUser} />} />
        <Route path="/reports/:reportSlug" element={<AdminDashboard user={user} onLogout={handleLogout} onUserUpdated={setUser} />} />
        <Route path="/discount-approvals" element={<AdminDashboard user={user} onLogout={handleLogout} onUserUpdated={setUser} />} />
        <Route path="/lead-management" element={<AdminDashboard user={user} onLogout={handleLogout} onUserUpdated={setUser} />} />
        <Route path="/public-links" element={<AdminDashboard user={user} onLogout={handleLogout} onUserUpdated={setUser} />} />
        <Route path="/users" element={<AdminDashboard user={user} onLogout={handleLogout} onUserUpdated={setUser} />} />
        <Route path="/team" element={<Navigate to="/users" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    )
  }

  if (user.role === 'marketing') {
    return (
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/login" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<MarketingDashboard user={user} onLogout={handleLogout} />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    )
  }

  // Counselor / Sales Rep & Group Manager Routes
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="/login" element={<Navigate to="/dashboard" replace />} />
      <Route path="/dashboard" element={<SalesDashboard user={user} onLogout={handleLogout} onUserUpdated={setUser} />} />
      <Route path="/queue" element={<SalesDashboard user={user} onLogout={handleLogout} onUserUpdated={setUser} />} />
      <Route path="/schedule" element={<SalesDashboard user={user} onLogout={handleLogout} onUserUpdated={setUser} />} />
      <Route path="/team" element={<SalesDashboard user={user} onLogout={handleLogout} onUserUpdated={setUser} />} />
      <Route path="/team-management" element={<SalesDashboard user={user} onLogout={handleLogout} onUserUpdated={setUser} />} />
      <Route path="/lead-management" element={<SalesDashboard user={user} onLogout={handleLogout} onUserUpdated={setUser} />} />
      <Route path="/public-links" element={<SalesDashboard user={user} onLogout={handleLogout} onUserUpdated={setUser} />} />
      <Route path="/reports" element={<SalesDashboard user={user} onLogout={handleLogout} onUserUpdated={setUser} />} />
      <Route path="/reports/:reportSlug" element={<SalesDashboard user={user} onLogout={handleLogout} onUserUpdated={setUser} />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}
