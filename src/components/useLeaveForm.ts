import { useLocation, useNavigate } from 'react-router'

/** Goes back after saving, so the phone's back button does not show the same page twice. */
export function useLeaveForm(fallback: string) {
  const navigate = useNavigate()
  const openedDirectly = useLocation().key === 'default'
  return () => (openedDirectly ? navigate(fallback, { replace: true }) : navigate(-1))
}
