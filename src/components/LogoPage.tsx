import type { ReactNode } from 'react'
import { LogoCredit } from './LogoCredit'
import { Page } from './Page'

interface LogoPageProps {
  title: string
  /** Leaves the title to screen readers. */
  hideTitle?: boolean
  /** Leaves out the bar at the top, for when nobody is logged in. */
  hideBar?: boolean
  children: ReactNode
}

/** A page with the logo and its credit at the bottom of the screen. */
export function LogoPage({ title, hideTitle, hideBar, children }: LogoPageProps) {
  return (
    <div className={hideBar ? 'logo-page without-bar' : 'logo-page'}>
      <Page title={title} hideTitle={hideTitle} hideBar={hideBar}>
        {children}
        <img className="logo" src={`${import.meta.env.BASE_URL}logo.webp`} alt="Diepenveense Lui" />
      </Page>
      <LogoCredit />
    </div>
  )
}
