import { Navigate, Route, Routes } from 'react-router'
import { NewPollPage } from './NewPollPage'
import { PollPage } from './PollPage'
import { PollsPage } from './PollsPage'

export function DatesFeature() {
  return (
    <Routes>
      <Route index element={<PollsPage />} />
      <Route path="new" element={<NewPollPage />} />
      <Route path=":pollId" element={<PollPage />} />
      <Route path="*" element={<Navigate to="/dates" replace />} />
    </Routes>
  )
}
