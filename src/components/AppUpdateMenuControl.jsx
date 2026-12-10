import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Download, RefreshCw, X } from 'lucide-react'
import {
  isNativeApk,
  getInstalledAppVersion,
  checkForAppUpdate,
  installAppUpdate,
} from '../services/appUpdater'

/**
 * APK-Only Sidebar Version Badge + Auto/Manual Update Available Popup.
 * Renders nothing on web browsers (Capacitor.isNativePlatform() === false).
 * Uses createPortal(document.body) so the popup always appears centered on mobile
 * even when the sidebar drawer is closed (transform: translateX(-100%)).
 */
export default function AppUpdateMenuControl({ showNotify = null }) {
  const native = isNativeApk()
  const [installed, setInstalled] = useState({ versionName: '1.0.0', versionCode: 1 })
  const [updateInfo, setUpdateInfo] = useState(null)
  const [showModal, setShowModal] = useState(false)
  const [checking, setChecking] = useState(false)
  const [installing, setInstalling] = useState(false)

  useEffect(() => {
    if (!native) return
    let cancelled = false

    getInstalledAppVersion().then(v => {
      if (!cancelled && v) setInstalled(v)
    })

    const runAutoCheck = () => {
      checkForAppUpdate()
        .then(res => {
          if (cancelled || !res?.supported) return
          setUpdateInfo(res)
          if (res.updateAvailable) {
            const dismissedKey = `${res.latestVersion}_${res.latestCode || 0}`
            if (sessionStorage.getItem('futureace_dismissed_update') !== dismissedKey) {
              setShowModal(true)
            }
          }
        })
        .catch(() => {})
    }

    // Small delay so app finishes initial mount cleanly on Android
    const timer = setTimeout(runAutoCheck, 800)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [native])

  if (!native) return null

  const handleManualCheck = async () => {
    setChecking(true)
    try {
      const res = await checkForAppUpdate()
      setUpdateInfo(res)
      if (res?.updateAvailable) {
        setShowModal(true)
      } else {
        showNotify?.('success', `You are on the latest version (v${installed.versionName}).`)
      }
    } catch (err) {
      showNotify?.('error', err.message || 'Unable to check for updates right now.')
    } finally {
      setChecking(false)
    }
  }

  const handleInstall = async () => {
    if (!updateInfo?.downloadUrl) return
    setInstalling(true)
    try {
      await installAppUpdate(updateInfo.downloadUrl)
      showNotify?.('success', 'Update ready — follow the prompt to finish updating.')
    } catch (err) {
      showNotify?.('error', err.message || 'Unable to update right now. Please try again.')
    } finally {
      setInstalling(false)
    }
  }

  const handleDismiss = () => {
    if (updateInfo?.latestVersion) {
      const dismissedKey = `${updateInfo.latestVersion}_${updateInfo.latestCode || 0}`
      sessionStorage.setItem('futureace_dismissed_update', dismissedKey)
    }
    setShowModal(false)
  }

  const hasUpdate = Boolean(updateInfo?.updateAvailable)

  const modalNode =
    showModal && updateInfo?.updateAvailable
      ? createPortal(
          <div
            onClick={handleDismiss}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 9999,
              background: 'rgba(15, 23, 42, 0.45)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 18,
            }}
          >
            <div
              onClick={e => e.stopPropagation()}
              style={{
                width: '100%',
                maxWidth: 360,
                background: '#ffffff',
                borderRadius: 14,
                border: '1px solid #e2e8f0',
                boxShadow: '0 16px 40px rgba(15, 23, 42, 0.18)',
                padding: '20px 20px 16px',
                color: '#0f172a',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
                    Update Available
                  </h3>
                  <div style={{ fontSize: 12, color: '#64748b', marginTop: 3 }}>
                    Futureace CRM <strong>{updateInfo.latestVersion}</strong> is ready to install.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDismiss}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#64748b',
                    cursor: 'pointer',
                    padding: 2,
                  }}
                >
                  <X size={18} />
                </button>
              </div>

              <div
                style={{
                  marginTop: 14,
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 12,
                }}
              >
                <div>
                  <div style={{ fontSize: 10.5, color: '#64748b' }}>Current</div>
                  <div style={{ fontWeight: 700, color: '#334155' }}>v{updateInfo.currentVersion}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 10.5, color: '#059669' }}>New</div>
                  <div style={{ fontWeight: 800, color: '#059669' }}>{updateInfo.latestVersion}</div>
                </div>
              </div>

              {installing && (
                <div
                  style={{
                    marginTop: 12,
                    padding: '8px 12px',
                    borderRadius: 8,
                    background: '#ecfdf5',
                    border: '1px solid #a7f3d0',
                    color: '#065f46',
                    fontSize: 12,
                    fontWeight: 600,
                    textAlign: 'center',
                  }}
                >
                  Updating, please wait...
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
                <button
                  type="button"
                  onClick={handleDismiss}
                  disabled={installing}
                  style={{
                    padding: '8px 14px',
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#334155',
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Later
                </button>
                <button
                  type="button"
                  onClick={handleInstall}
                  disabled={installing}
                  style={{
                    padding: '8px 16px',
                    borderRadius: 8,
                    border: 'none',
                    background: '#059669',
                    color: '#ffffff',
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <Download size={14} />
                  <span>{installing ? 'Updating, please wait...' : 'Update Now'}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )
      : null

  return (
    <>
      <button
        type="button"
        onClick={hasUpdate ? () => setShowModal(true) : handleManualCheck}
        disabled={checking}
        style={{
          width: '100%',
          marginBottom: 8,
          padding: '7px 10px',
          borderRadius: 8,
          border: hasUpdate ? '1px solid #34d399' : '1px solid rgba(255,255,255,0.16)',
          background: hasUpdate ? 'rgba(16, 185, 129, 0.16)' : 'rgba(255,255,255,0.06)',
          color: '#e2e8f0',
          fontSize: 11.5,
          fontWeight: 600,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
        }}
        title="Tap to check for Futureace CRM APK updates"
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <RefreshCw size={12} />
          <span>App v{installed.versionName}</span>
        </span>
        {hasUpdate ? (
          <span
            style={{
              background: '#10b981',
              color: '#fff',
              fontSize: 10,
              fontWeight: 800,
              padding: '2px 6px',
              borderRadius: 99,
            }}
          >
            Update
          </span>
        ) : (
          <span style={{ fontSize: 10, opacity: 0.75 }}>{checking ? 'Checking...' : 'Check'}</span>
        )}
      </button>

      {modalNode}
    </>
  )
}
