import React, { useState, useEffect } from 'react'
import { Download, RefreshCw, X, Sparkles } from 'lucide-react'
import {
  isNativeApk,
  getInstalledAppVersion,
  checkForAppUpdate,
  installAppUpdate,
} from '../services/appUpdater'

/**
 * APK-Only Sidebar Version Badge + Auto/Manual Update Available Popup.
 * Renders nothing on web browsers (Capacitor.isNativePlatform() === false).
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

    checkForAppUpdate()
      .then(res => {
        if (cancelled || !res?.supported) return
        setUpdateInfo(res)
        if (res.updateAvailable) {
          const dismissedTag = sessionStorage.getItem('futureace_dismissed_update_tag')
          if (dismissedTag !== res.latestVersion) {
            setShowModal(true)
          }
        }
      })
      .catch(() => {})

    return () => {
      cancelled = true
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
      showNotify?.('success', 'Update downloaded — follow Android prompt to install.')
    } catch (err) {
      showNotify?.('error', err.message || 'Failed to download or install update.')
    } finally {
      setInstalling(false)
    }
  }

  const handleDismiss = () => {
    if (updateInfo?.latestVersion) {
      sessionStorage.setItem('futureace_dismissed_update_tag', updateInfo.latestVersion)
    }
    setShowModal(false)
  }

  const hasUpdate = Boolean(updateInfo?.updateAvailable)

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
          {hasUpdate ? <Sparkles size={13} color="#34d399" /> : <RefreshCw size={12} />}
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

      {showModal && updateInfo?.updateAvailable && (
        <div
          className="modal-overlay"
          style={{ zIndex: 2000 }}
          onClick={handleDismiss}
        >
          <div
            className="modal-card"
            style={{ maxWidth: 420, width: '92%', overflow: 'hidden' }}
            onClick={e => e.stopPropagation()}
          >
            <div className="modal-header" style={{ background: '#0f172a', color: '#fff', padding: '14px 16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Sparkles size={18} color="#34d399" />
                <div>
                  <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>Update Available</h3>
                  <div style={{ fontSize: 11, opacity: 0.85, marginTop: 2 }}>
                    Futureace CRM {updateInfo.latestVersion}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDismiss}
                style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer', padding: 4 }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: 8,
                  padding: '10px 12px',
                  fontSize: 12,
                }}
              >
                <div>
                  <div style={{ color: '#64748b', fontSize: 10.5 }}>Current Version</div>
                  <div style={{ fontWeight: 700, color: '#334155' }}>
                    v{updateInfo.currentVersion} (#{updateInfo.currentCode})
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ color: '#059669', fontSize: 10.5 }}>New Version</div>
                  <div style={{ fontWeight: 800, color: '#059669' }}>
                    {updateInfo.latestVersion}
                  </div>
                </div>
              </div>

              {updateInfo.releaseNotes && (
                <div
                  style={{
                    fontSize: 12,
                    color: '#475569',
                    background: '#f8fafc',
                    borderRadius: 8,
                    padding: '10px 12px',
                    maxHeight: 140,
                    overflowY: 'auto',
                    whiteSpace: 'pre-wrap',
                    lineHeight: 1.5,
                  }}
                >
                  {updateInfo.releaseNotes}
                </div>
              )}

              <div style={{ fontSize: 11.5, color: '#64748b' }}>
                Tap <strong>Update Now</strong> to download and install the latest Futureace CRM APK directly on your device.
              </div>
            </div>

            <div className="modal-footer" style={{ padding: '10px 16px', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn-pulse-secondary" onClick={handleDismiss} disabled={installing}>
                Later
              </button>
              <button
                type="button"
                className="btn-pulse"
                onClick={handleInstall}
                disabled={installing}
                style={{
                  background: '#059669',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Download size={14} />
                <span>{installing ? 'Downloading APK...' : 'Update Now'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

