// Sets up push notifications: makes the keys once, stores them in Supabase and
// puts the Edge Function online. Safe to run again, for example after a change
// to the function. The private key is never shown and does not stay here.
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

function supabase(args, options = {}) {
  // On Windows, npx is a script that needs a shell.
  const command = ['npx', 'supabase', ...args.map((arg) => (/\s/.test(arg) ? `"${arg}"` : arg))].join(' ')
  return spawnSync(command, { shell: true, encoding: 'utf8', stdio: 'inherit', ...options })
}

function stop(message) {
  console.error(message)
  process.exit(1)
}

const listed = supabase(['secrets', 'list'], { stdio: ['inherit', 'pipe', 'inherit'] })
if (listed.status !== 0) stop('Could not read the secrets. Run "npx supabase login" and "npx supabase link" first.')

if (/\bVAPID_KEYS\b/.test(listed.stdout)) {
  // New keys would silence every phone until its owner opens the app again.
  console.log('The keys are already there.')
} else {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign'])
  const publicKey = Buffer.from(await crypto.subtle.exportKey('raw', pair.publicKey)).toString('base64url')
  const { d } = await crypto.subtle.exportKey('jwk', pair.privateKey)
  const folder = mkdtempSync(join(tmpdir(), 'push-'))
  let saved
  try {
    const file = join(folder, 'keys')
    writeFileSync(file, `VAPID_KEYS=${publicKey}.${d}\n`, { mode: 0o600 })
    saved = supabase(['secrets', 'set', '--env-file', file])
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
  if (saved?.status !== 0) stop('Could not store the keys.')
  console.log('The keys are made and stored in Supabase.')
}

if (supabase(['functions', 'deploy', 'push', '--use-api']).status !== 0) stop('Could not put the function online.')
console.log('Push notifications are set up.')
