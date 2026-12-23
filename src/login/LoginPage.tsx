import { useState } from 'react'
import { Page } from '../components/Page'
import { CodeForm } from './CodeForm'
import { EmailForm } from './EmailForm'
import { clearPendingEmail, readPendingEmail, savePendingEmail } from './pendingEmail'

export function LoginPage() {
  const [email, setEmail] = useState(readPendingEmail)

  return (
    <Page title="Inloggen">
      {email === null ? (
        <EmailForm
          onSent={(sentTo) => {
            savePendingEmail(sentTo)
            setEmail(sentTo)
          }}
        />
      ) : (
        <CodeForm
          email={email}
          onLoggedIn={clearPendingEmail}
          onStartOver={() => {
            clearPendingEmail()
            setEmail(null)
          }}
        />
      )}
    </Page>
  )
}
