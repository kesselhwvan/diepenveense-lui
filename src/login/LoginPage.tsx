import { useState } from 'react'
import { LogoPage } from '../components/LogoPage'
import { CodeForm } from './CodeForm'
import { EmailForm } from './EmailForm'
import { clearPendingEmail, readPendingEmail, savePendingEmail } from './pendingEmail'

export function LoginPage() {
  const [email, setEmail] = useState(readPendingEmail)

  return (
    <LogoPage title="Inloggen" hideBar>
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
          onNewCode={() => savePendingEmail(email)}
          onStartOver={() => {
            clearPendingEmail()
            setEmail(null)
          }}
        />
      )}
    </LogoPage>
  )
}
