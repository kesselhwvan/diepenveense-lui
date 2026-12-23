import { useNavigate } from 'react-router'

/**
 * Goes to the previous page, just like the phone's own back button. If the app
 * was opened on this page, there is no previous page and it goes to `parent`.
 */
export function useGoBack(parent: string) {
  const navigate = useNavigate()
  return () => {
    // React Router counts the pages visited inside the app in `idx`.
    if (window.history.state?.idx > 0) navigate(-1)
    else navigate(parent, { replace: true })
  }
}
