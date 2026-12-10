import { Capacitor } from '@capacitor/core'
import { PushNotifications } from '@capacitor/push-notifications'
import { api } from '../api'

const STORAGE_TOKEN_KEY = 'futureace_fcm_token'
let listenersBound = false

export async function initPushNotifications(onNavigate = null) {
  if (!Capacitor.isNativePlatform()) return

  try {
    let perm = await PushNotifications.checkPermissions()
    if (perm.receive === 'prompt' || perm.receive === 'prompt-with-rationale') {
      perm = await PushNotifications.requestPermissions()
    }
    if (perm.receive !== 'granted') {
      console.warn('[Push] Notification permission not granted.')
      return
    }

    if (!listenersBound) {
      listenersBound = true

      await PushNotifications.addListener('registration', async tokenObj => {
        const token = String(tokenObj?.value || '').trim()
        if (!token) return
        localStorage.setItem(STORAGE_TOKEN_KEY, token)
        try {
          await api.registerFcmToken(token, Capacitor.getPlatform())
        } catch (err) {
          console.warn('[Push] Failed to save FCM token to server:', err.message)
        }
      })

      await PushNotifications.addListener('registrationError', err => {
        console.warn('[Push] Registration error:', err)
      })

      await PushNotifications.addListener('pushNotificationActionPerformed', action => {
        const route = action?.notification?.data?.route
        if (route && typeof onNavigate === 'function') {
          onNavigate(route)
        }
      })
    }

    await PushNotifications.register()
  } catch (err) {
    console.warn('[Push] Init failed:', err?.message || err)
  }
}

export async function unregisterPushNotifications() {
  if (!Capacitor.isNativePlatform()) return
  const savedToken = localStorage.getItem(STORAGE_TOKEN_KEY)
  if (!savedToken) return
  try {
    await api.removeFcmToken(savedToken)
  } catch {
    // ignore logout network errors
  } finally {
    localStorage.removeItem(STORAGE_TOKEN_KEY)
  }
}

