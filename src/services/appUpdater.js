import { Capacitor, registerPlugin } from '@capacitor/core'

const AppUpdaterPlugin = registerPlugin('AppUpdater')

const GITHUB_REPO = 'futurxteam/LM-fe'
const GITHUB_API = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`

export function isNativeApk() {
  try {
    return Capacitor.isNativePlatform()
  } catch {
    return false
  }
}

function extractSemver(str) {
  if (!str) return [0, 0, 0]
  const m = String(str).match(/\d+(\.\d+)*/)
  if (!m) return [0, 0, 0]
  return m[0].split('.').map(n => parseInt(n, 10) || 0)
}

function isSemverNewer(latestStr, currentStr) {
  const l = extractSemver(latestStr)
  const c = extractSemver(currentStr)
  for (let i = 0; i < Math.max(l.length, c.length); i++) {
    const lNum = l[i] || 0
    const cNum = c[i] || 0
    if (lNum > cNum) return true
    if (lNum < cNum) return false
  }
  return false
}

export async function getInstalledAppVersion() {
  if (!isNativeApk()) return null
  try {
    const info = await AppUpdaterPlugin.getVersion()
    return {
      versionCode: Number(info?.versionCode) || 1,
      versionName: String(info?.versionName || '1.0.0'),
    }
  } catch {
    return { versionCode: 1, versionName: '1.0.0' }
  }
}

export async function checkForAppUpdate() {
  if (!isNativeApk()) {
    return { supported: false, updateAvailable: false }
  }

  const installed = await getInstalledAppVersion()
  const response = await fetch(`${GITHUB_API}?t=${Date.now()}`, {
    headers: { Accept: 'application/vnd.github+json' },
  })
  if (!response.ok) {
    throw new Error(`Update check failed (HTTP ${response.status})`)
  }

  const release = await response.json()
  const latestTag = release.tag_name || release.name || ''
  const codeMatch = String(release.body || '').match(/versionCode\s*[:=]\s*(\d+)/i)
  const latestVersionCode = codeMatch ? Number(codeMatch[1]) : 0

  const isNewerByCode = latestVersionCode > 0 && latestVersionCode > (installed?.versionCode || 0)
  const isNewerByTag = isSemverNewer(latestTag, installed?.versionName || '')
  const updateAvailable = isNewerByCode || isNewerByTag

  const apkAsset = (release.assets || []).find(a =>
    String(a?.name || '').toLowerCase().endsWith('.apk')
  )

  return {
    supported: true,
    updateAvailable: Boolean(updateAvailable && apkAsset?.browser_download_url),
    currentVersion: installed?.versionName || '1.0.0',
    currentCode: installed?.versionCode || 1,
    latestVersion: latestTag || '',
    latestCode: latestVersionCode,
    releaseNotes: String(release.body || '')
      .replace(/versionCode\s*[:=]\s*\d+/gi, '')
      .replace(/versionName\s*[:=]\s*[^\n]+/gi, '')
      .trim(),
    downloadUrl: apkAsset?.browser_download_url || '',
  }
}

export async function installAppUpdate(downloadUrl) {
  if (!isNativeApk()) return
  await AppUpdaterPlugin.downloadAndInstall({ url: downloadUrl })
}

