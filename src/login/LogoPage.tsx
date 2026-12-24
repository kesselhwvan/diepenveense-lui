import type { ReactNode } from 'react'
import { LogoCredit } from './LogoCredit'
import { Page } from '../components/Page'

interface LogoPageProps {
  title: string
  children: ReactNode
}

/** A page with the logo and its credit at the bottom of the screen. */
export function LogoPage({ title, children }: LogoPageProps) {
  return (
    <div className="logo-page">
      <Page title={title} hideBar>
        {children}
        <img className="logo" src={`${import.meta.env.BASE_URL}logo.webp`} alt="Diepenveense Lui" />
      </Page>
      <LogoCredit />
    </div>
  )
}
