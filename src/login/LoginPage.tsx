import { useState } from 'react'
import { Page } from '../components/Page'
import { CodeForm } from './CodeForm'
import { EmailForm } from './EmailForm'
import { LogoCredit } from './LogoCredit'
import { clearPendingEmail, readPendingEmail, savePendingEmail } from './pendingEmail'

export function LoginPage() {
  const [email, setEmail] = useState(readPendingEmail)

  return (
    <div className="login">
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
            onNewCode={() => savePendingEmail(email)}
            onStartOver={() => {
              clearPendingEmail()
              setEmail(null)
            }}
          />
        )}
        <img className="logo" src={`${import.meta.env.BASE_URL}logo.webp`} alt="Diepenveense Lui" />
      </Page>
      <LogoCredit />
    </div>
  )
}
