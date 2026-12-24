import type { ReactNode } from 'react'
import { LogoCredit } from './LogoCredit'
import { Page } from './Page'

interface LogoPageProps {
  title: string
  hideTitle?: boolean
  action?: ReactNode
  children: ReactNode
}

/** A page with the logo and its credit at the bottom of the screen. */
export function LogoPage({ children, ...page }: LogoPageProps) {
  return (
    <div className="logo-page">
      <Page {...page}>
        {children}
        <img className="logo" src={`${import.meta.env.BASE_URL}logo.webp`} alt="Diepenveense Lui" />
      </Page>
      <LogoCredit />
    </div>
  )
}
