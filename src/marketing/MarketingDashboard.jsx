import React, { useState, useCallback } from 'react'
import { PieChart, LogOut, Menu, X } from 'lucide-react'
import DemographicsReportView from '../components/DemographicsReportView'
import AppUpdateMenuControl from '../components/AppUpdateMenuControl'

export default function MarketingDashboard({ user, onLogout }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [toast, setToast] = useState(null)

  const showNotify = useCallback((message, type = 'success') => {
    setToast({ message, type })
    setTimeout(() => {
      setToast(prev => (prev && prev.message === message ? null : prev))
    }, 3500)
  }, [])

  const userInitials =
    user?.avatar ||
    (user?.name || 'MK')
      .split(' ')
      .filter(Boolean)
      .map(part => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase()

  return (
    <div className="app-container">
      {/* Toast Notification */}
      {toast && (
        <div
          style={{
            position: 'fixed',
            top: 20,
            right: 20,
            zIndex: 9999,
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

      {/* Mobile Backdrop Overlay */}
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
            className="nav-item active"
            onClick={() => setMobileMenuOpen(false)}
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
              <div
                style={{
                  fontSize: 11,
                  color: '#7dd3fc',
                  fontWeight: 600,
                }}
              >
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
                <h1 className="page-title">Lead Demographics Report</h1>
                <p className="page-subtitle">
                  Futureace Academy CRM • Marketing Analytics &amp; Audience Insights
                </p>
              </div>
            </div>
          </div>

          <DemographicsReportView showToast={showNotify} />
        </div>
      </main>
    </div>
  )
}

