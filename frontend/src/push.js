// App notifications (Web Push): the shop's updates pop up on the phone or computer, even with the site closed.
import { api, readSession } from './api.js'

export function pushSupported() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

/** iPhones and iPads show notifications only for shops added to the Home Screen. */
export function needsInstallFirst() {
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const installed = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
  return apple && !installed
}

async function registration() {
  // In development there is no service worker, so this waits for one that never comes.
  return navigator.serviceWorker.ready
}

/** 'on', 'off', 'blocked' or 'unsupported'. */
export async function pushState() {
  if (!pushSupported()) return 'unsupported'
  if (Notification.permission === 'denied') return 'blocked'
  if (Notification.permission !== 'granted') return 'off'
  const subscription = await (await registration()).pushManager.getSubscription()
  return subscription ? 'on' : 'off'
}

function keyBytes(base64url) {
  const text = atob(base64url.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(text, (c) => c.charCodeAt(0))
}

/** Asks the browser for permission, then tells the shop where to send. Returns the new state. */
export async function turnOnPush(publicKey) {
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return permission === 'denied' ? 'blocked' : 'off'
  const manager = (await registration()).pushManager
  let subscription = await manager.getSubscription()
  try {
    if (!subscription) subscription = await manager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) })
  } catch {
    // Subscribed earlier with another key (the shop's key was reset): start again.
    await subscription?.unsubscribe()
    subscription = await manager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) })
  }
  await api('/me/push', { method: 'POST', body: subscription.toJSON() })
  return 'on'
}

export async function turnOffPush() {
  const subscription = await (await registration()).pushManager.getSubscription()
  if (!subscription) return 'off'
  await api('/me/push/off', { method: 'POST', body: { endpoint: subscription.endpoint } })
  await subscription.unsubscribe()
  return 'off'
}

/**
 * On sign-out: this phone stops getting the customer's notifications, so the next person to use it doesn't see them.
 * Takes the token now, because the session is cleared straight after.
 */
export function forgetThisDevice() {
  const token = readSession()?.token
  if (!token || !pushSupported() || Notification.permission !== 'granted') return
  navigator.serviceWorker.getRegistration().then(async (reg) => {
    const subscription = await reg?.pushManager.getSubscription()
    if (!subscription) return
    await fetch('/api/me/push/off', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ endpoint: subscription.endpoint }),
    }).catch(() => {})
    await subscription.unsubscribe()
  }).catch(() => {})
}
