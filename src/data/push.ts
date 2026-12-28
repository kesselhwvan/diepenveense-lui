/**
 * Push notifications on this phone. They are meant to be on, but a phone only
 * allows them after its owner has tapped a button. See `public/push-sw.js` for
 * how they show, and `supabase/functions/push` for how they are sent.
 */
import { getCurrentUserId } from './auth'
import { createStore } from './store'
import { call, db, functionsUrl } from './supabase'

/**
 * - unknown: still finding out
 * - unavailable: this browser cannot do it, or it is not set up on the server
 * - install: an iPhone can only do it from the home screen
 * - blocked: turned off in the settings of the phone
 */
export type PushState = 'unknown' | 'unavailable' | 'install' | 'blocked' | 'off' | 'on'

let state: PushState = 'unknown'
let serverKey: string | undefined
const listeners = new Set<() => void>()

export function getPushState(): PushState {
  return state
}

export function subscribePush(onChange: () => void): () => void {
  listeners.add(onChange)
  return () => listeners.delete(onChange)
}

function setState(value: PushState) {
  if (state === value) return
  state = value
  listeners.forEach((listener) => listener())
}

// Whoever says no on this phone is not asked again.
const declinedKey = 'push-declined'
// Which phone address the server has, and for whom.
const savedKey = 'push-saved'

export function hasDeclinedPush(): boolean {
  return localStorage.getItem(declinedKey) !== null
}

export function declinePush() {
  localStorage.setItem(declinedKey, '1')
  listeners.forEach((listener) => listener())
}

function isIPhoneBrowser(): boolean {
  const isApple = /iPhone|iPad/.test(navigator.userAgent)
  return isApple && !window.matchMedia('(display-mode: standalone)').matches
}

async function getServerKey(): Promise<string> {
  if (serverKey) return serverKey
  const response = await fetch(`${functionsUrl}/push`)
  if (!response.ok) throw new Error('Not set up.')
  const { publicKey } = await response.json()
  return (serverKey = publicKey as string)
}

/** Finds out how things are. Also turns it on again where it was allowed before, such as after logging in. */
export async function checkPush(): Promise<void> {
  try {
    if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) {
      return setState(isIPhoneBrowser() ? 'install' : 'unavailable')
    }
    const registration = await navigator.serviceWorker.getRegistration()
    if (!registration) return setState('unavailable')
    if (Notification.permission === 'denied') return setState('blocked')
    const phone = await registration.pushManager.getSubscription()
    const isAllowed = Notification.permission === 'granted' && !hasDeclinedPush()
    if (isAllowed && phone) {
      await save(phone)
      return setState('on')
    }
    await getServerKey()
    if (!isAllowed) return setState('off')
    await subscribe(registration)
    setState('on')
  } catch {
    // Without a connection, this is tried again the next time.
    if (state === 'unknown') setState('unavailable')
  }
}

/** Only right after a tap, or the phone does not ask for permission. Returns how it went. */
export async function turnOnPush(): Promise<PushState> {
  const permission = await Notification.requestPermission()
  if (permission === 'granted') {
    const registration = await navigator.serviceWorker.ready
    await subscribe(registration)
    localStorage.removeItem(declinedKey)
    setState('on')
  } else {
    setState(permission === 'denied' ? 'blocked' : 'off')
  }
  return state
}

export async function turnOffPush(): Promise<void> {
  await forgetPhone()
  declinePush()
  setState('off')
}

/** For logging out: the next person on this phone must not get your notifications. */
export async function forgetPhone(): Promise<void> {
  if (!('serviceWorker' in navigator && 'PushManager' in window)) return
  const registration = await navigator.serviceWorker.getRegistration()
  const phone = await registration?.pushManager.getSubscription()
  localStorage.removeItem(savedKey)
  if (!phone) return
  // The phone itself is enough to stop it. The server then hears that the address is gone.
  await phone.unsubscribe()
  await call('remove_push_phone', { p_endpoint: phone.endpoint }).catch(() => {})
}

async function subscribe(registration: ServiceWorkerRegistration): Promise<void> {
  const key = (await getServerKey()).replace(/-/g, '+').replace(/_/g, '/')
  const applicationServerKey = Uint8Array.from(atob(key), (character) => character.charCodeAt(0))
  const options = { userVisibleOnly: true, applicationServerKey }
  let phone: PushSubscription
  try {
    phone = await registration.pushManager.subscribe(options)
  } catch (error) {
    // It was made with an older key of the server.
    const old = await registration.pushManager.getSubscription()
    if (!old) throw error
    await old.unsubscribe()
    phone = await registration.pushManager.subscribe(options)
  }
  await save(phone)
}

async function save(phone: PushSubscription): Promise<void> {
  const { endpoint, keys } = phone.toJSON()
  const saved = `${await getCurrentUserId()} ${endpoint}`
  if (localStorage.getItem(savedKey) === saved) return
  await call('save_push_phone', { p_endpoint: endpoint, p_p256dh: keys?.p256dh, p_auth: keys?.auth })
  localStorage.setItem(savedKey, saved)
}

/** Opens the page of a notification that was tapped while the app was open. */
export function openTappedPages() {
  navigator.serviceWorker?.addEventListener('message', (event) => {
    const path = event.data?.open
    if (typeof path === 'string' && path.startsWith('/')) window.location.hash = path
  })
}

/** The kinds of notifications. Admins choose which ones are sent. */
export type PushKind = 'added_trip' | 'added_poll' | 'ready' | 'settled' | 'expense'

export const pushKinds = createStore<PushKind[]>('push-kinds', async () => {
  const { data } = await db
    .from('push_kinds')
    .select('kind')
    .eq('enabled', true)
    .order('kind')
    .overrideTypes<{ kind: PushKind }[], { merge: false }>()
    .throwOnError()
  return data.map((row) => row.kind)
})

/** Admins only. */
export function setPushKind(kind: PushKind, enabled: boolean): Promise<void> {
  return pushKinds.changeAtOnce(
    () => call('set_push_kind', { p_kind: kind, p_enabled: enabled }),
    (data) => (enabled ? [...data, kind].sort() : data.filter((other) => other !== kind)),
  )
}
