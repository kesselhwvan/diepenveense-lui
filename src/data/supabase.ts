import { createClient } from '@supabase/supabase-js'

// Both values are public: the security rules in the database protect the data.
// Never put the secret key here. The variables are only for testing.
const url = import.meta.env.VITE_SUPABASE_URL ?? 'https://rtzlznezfsqdtoqqriko.supabase.co'
const publishableKey =
  import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_yOGHlOpghgNV1GZUqjk5UA_ogvBmMxF'

/** Only files in src/data may use this. */
export const supabase = createClient(url, publishableKey, {
  auth: { detectSessionInUrl: false },
})
