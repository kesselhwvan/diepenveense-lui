import { afterEach, expect, it, vi } from 'vitest'
import { toMessage, type PushRow } from './message'
import { authorize, encrypt, fromBase64Url, readSender, sendPush, toBase64Url } from './webPush'

// The example in RFC 8291, section 5.
const example = {
  phone: {
    endpoint: 'https://push.example.net/push/x',
    p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
    auth: 'BTBZMqHH6r4Tts7J_aSIgg',
  },
  publicKey: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  privateKey: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  message: 'When I grow up, I want to be a watermelon',
  encrypted:
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
}

async function examplePair(): Promise<CryptoKeyPair> {
  const point = fromBase64Url(example.publicKey)
  const jwk = {
    kty: 'EC',
    crv: 'P-256',
    x: toBase64Url(point.slice(1, 33)),
    y: toBase64Url(point.slice(33)),
  }
  const curve = { name: 'ECDH', namedCurve: 'P-256' }
  return {
    publicKey: await crypto.subtle.importKey('jwk', jwk, curve, true, []),
    privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d: example.privateKey }, curve, true, ['deriveBits']),
  }
}

it('encrypts exactly like the example in the standard', async () => {
  const bytes = await encrypt(example.message, example.phone, await examplePair(), fromBase64Url(example.salt))
  expect(toBase64Url(bytes)).toBe(example.encrypted)
})

it('never sends the same bytes twice', async () => {
  const once = toBase64Url(await encrypt('x', example.phone))
  expect(toBase64Url(await encrypt('x', example.phone))).not.toBe(once)
})

it('signs who sends it, for one service and a limited time', async () => {
  const sender = await readSender(`${example.publicKey}.${example.privateKey}`)
  const now = new Date('2027-01-01T00:00:00Z')
  const header = await authorize('https://web.push.apple.com/abc', sender, 'https://example.com', now)
  const [, token = '', key] = /^vapid t=([^,]+), k=(.+)$/.exec(header) ?? []
  expect(key).toBe(example.publicKey)
  const [head = '', claims = '', signature = ''] = token.split('.')
  expect(JSON.parse(atob(head))).toEqual({ typ: 'JWT', alg: 'ES256' })
  expect(JSON.parse(new TextDecoder().decode(fromBase64Url(claims)))).toEqual({
    aud: 'https://web.push.apple.com',
    exp: now.getTime() / 1000 + 12 * 60 * 60,
    sub: 'https://example.com',
  })
  const algorithm = { name: 'ECDSA', namedCurve: 'P-256' }
  const publicKey = await crypto.subtle.importKey('raw', fromBase64Url(example.publicKey), algorithm, false, ['verify'])
  const signed = new TextEncoder().encode(`${head}.${claims}`)
  const isValid = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, publicKey, fromBase64Url(signature), signed)
  expect(isValid).toBe(true)
})

afterEach(() => vi.unstubAllGlobals())

it('sends only what a push service needs', async () => {
  const send = vi.fn(async (_url: string, _request: RequestInit) => new Response(null, { status: 201 }))
  vi.stubGlobal('fetch', send)
  const sender = await readSender(`${example.publicKey}.${example.privateKey}`)
  const answer = await sendPush('Anna heeft je toegevoegd.', example.phone, sender, 'https://example.com')
  expect(answer.status).toBe(201)

  const [url, request] = send.mock.calls[0]!
  expect(url).toBe(example.phone.endpoint)
  expect(request.method).toBe('POST')
  // Following a redirect could lead to another server than the one that was checked.
  expect(request.redirect).toBe('manual')
  expect(request.headers).toEqual({
    Authorization: expect.stringMatching(/^vapid t=.+, k=.+$/),
    'Content-Encoding': 'aes128gcm',
    'Content-Type': 'application/octet-stream',
    TTL: '86400',
  })
  expect(new TextDecoder('latin1').decode(request.body as Uint8Array)).not.toContain('Anna')
})

const row: PushRow = {
  ...example.phone,
  kind: 'added',
  group_name: 'Reis',
  actor_name: 'Anna',
  description: null,
  cents: null,
  path: '/expenses/x',
}

it.each([
  [{}, 'Anna heeft je toegevoegd.'],
  [{ kind: 'picked', picked_day: '2027-03-13', picked_days: 1 }, 'Geprikt: zaterdag 13 maart.'],
  [{ kind: 'picked', picked_day: '2027-07-31', picked_days: 2 }, 'Geprikt: za 31 jul t/m zo 1 aug.'],
  [{ kind: 'picked' }, 'De datum is geprikt.'],
  [{ actor_name: null }, 'Iemand heeft je toegevoegd.'],
  [{ kind: 'ready' }, 'Iedereen is klaar. Jullie kunnen verrekenen.'],
  [{ kind: 'settled', cents: -2900 }, 'Verrekend. Jij betaalt €29,00.'],
  [{ kind: 'settled', cents: 105400 }, 'Verrekend. Jij krijgt €1.054,00 terug.'],
  [{ kind: 'settled', cents: 0 }, 'Verrekend. Je hoeft niets te betalen.'],
  [{ kind: 'expense', cents: 400, description: 'Bier' }, 'Anna heeft Bier toegevoegd. Jouw deel: €4,00.'],
  [{ kind: 'expense', cents: 400, description: '' }, 'Anna heeft een uitgave toegevoegd. Jouw deel: €4,00.'],
  [{ kind: 'later' }, 'Er is iets nieuws.'],
])('says what happened: %j', (changed, body) => {
  expect(toMessage({ ...row, ...changed })).toEqual({ title: 'Reis', body, path: '/expenses/x' })
})
