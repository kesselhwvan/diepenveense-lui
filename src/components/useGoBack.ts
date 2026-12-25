import { useNavigate } from 'react-router'

/**
 * Goes to the previous page, just like the phone's own back button. If the app
 * was opened on this page, there is no previous page and it goes to `parent`.
 * More `steps` skip the pages in between, such as those of something that was deleted.
 */
export function useGoBack(parent: string, steps = 1) {
  const navigate = useNavigate()
  return () => {
    // React Router counts the pages visited inside the app in `idx`.
    if (window.history.state?.idx >= steps) navigate(-steps)
    else navigate(parent, { replace: true })
  }
}
