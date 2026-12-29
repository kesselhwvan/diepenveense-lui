// Encrypts and sends a push message, as in RFC 8291 (encryption) and RFC 8292
// (who sends it). Only the phone itself can read the message.

export interface Phone {
  endpoint: string
  /** The public key of the phone. */
  p256dh: string
  /** A secret that only the phone and this server know. */
  auth: string
}

/** Who sends the messages. Without the private key, nobody else can do so. */
export interface Sender {
  publicKey: string
  signingKey: CryptoKey
}

type Bytes = Uint8Array<ArrayBuffer>

const curve = { name: 'ECDH', namedCurve: 'P-256' }
const utf8 = (text: string): Bytes => new TextEncoder().encode(text)

export function toBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function fromBase64Url(text: string): Bytes {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(binary, (character) => character.charCodeAt(0))
}

function join(...parts: Uint8Array[]): Bytes {
  const all = new Uint8Array(parts.reduce((length, part) => length + part.length, 0))
  let at = 0
  for (const part of parts) {
    all.set(part, at)
    at += part.length
  }
  return all
}

/** The keys are the public and the private one, with a dot between them. See scripts/setup-push.mjs. */
export async function readSender(keys: string): Promise<Sender> {
  const [publicKey = '', d = ''] = keys.split('.')
  const point = fromBase64Url(publicKey)
  const jwk = {
    kty: 'EC',
    crv: 'P-256',
    x: toBase64Url(point.slice(1, 33)),
    y: toBase64Url(point.slice(33, 65)),
    d,
  }
  const algorithm = { name: 'ECDSA', namedCurve: 'P-256' }
  return { publicKey, signingKey: await crypto.subtle.importKey('jwk', jwk, algorithm, false, ['sign']) }
}

async function derive(secret: Bytes, salt: Bytes, info: Bytes, length: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8),
  )
}

const recordSize = 4096

/** The key pair and the salt are new for every message. Only a test gives its own. */
export async function encrypt(
  message: string,
  phone: Phone,
  pair?: CryptoKeyPair,
  salt: Bytes = crypto.getRandomValues(new Uint8Array(16)),
): Promise<Bytes> {
  const own = pair ?? ((await crypto.subtle.generateKey(curve, true, ['deriveBits'])) as CryptoKeyPair)
  const ownPublic = new Uint8Array(await crypto.subtle.exportKey('raw', own.publicKey))
  const phonePublic = fromBase64Url(phone.p256dh)
  const phoneKey = await crypto.subtle.importKey('raw', phonePublic, curve, false, [])
  const shared = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: phoneKey }, own.privateKey, 256),
  )

  const info = join(utf8('WebPush: info\0'), phonePublic, ownPublic)
  const secret = await derive(shared, fromBase64Url(phone.auth), info, 32)
  const contentKey = await derive(secret, salt, utf8('Content-Encoding: aes128gcm\0'), 16)
  const nonce = await derive(secret, salt, utf8('Content-Encoding: nonce\0'), 12)

  const key = await crypto.subtle.importKey('raw', contentKey, 'AES-GCM', false, ['encrypt'])
  // A 2 marks the end of the last and only record.
  const plain = join(utf8(message), new Uint8Array([2]))
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, plain))

  const size = new Uint8Array(4)
  new DataView(size.buffer).setUint32(0, recordSize)
  return join(salt, size, new Uint8Array([ownPublic.length]), ownPublic, sealed)
}

const validFor = 12 * 60 * 60

/** Proves to the push service who sends this. Valid for one service and half a day. */
export async function authorize(endpoint: string, sender: Sender, contact: string, now: Date): Promise<string> {
  const part = (value: unknown) => toBase64Url(utf8(JSON.stringify(value)))
  const expires = Math.floor(now.getTime() / 1000) + validFor
  const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({
    aud: new URL(endpoint).origin,
    exp: expires,
    sub: contact,
  })}`
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    sender.signingKey,
    utf8(unsigned),
  )
  return `vapid t=${unsigned}.${toBase64Url(new Uint8Array(signature))}, k=${sender.publicKey}`
}

// A phone that is off gets the message until then.
const keepFor = 24 * 60 * 60

export async function sendPush(
  message: string,
  phone: Phone,
  sender: Sender,
  contact: string,
): Promise<Response> {
  return await fetch(phone.endpoint, {
    method: 'POST',
    headers: {
      Authorization: await authorize(phone.endpoint, sender, contact, new Date()),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(keepFor),
    },
    body: await encrypt(message, phone),
    signal: AbortSignal.timeout(8000),
    // The address was checked when it was saved, so it must not lead elsewhere.
    redirect: 'manual',
  })
}
