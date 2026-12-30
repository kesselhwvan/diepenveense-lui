import { Navigate, Route, Routes } from 'react-router'
import { EditPollPage } from './EditPollPage'
import { NewPollPage } from './NewPollPage'
import { PollPage } from './PollPage'
import { PollsPage } from './PollsPage'

export function DatesFeature() {
  return (
    <Routes>
      <Route index element={<PollsPage />} />
      <Route path="new" element={<NewPollPage />} />
      <Route path=":pollId/:tab?" element={<PollPage />} />
      <Route path=":pollId/edit" element={<EditPollPage />} />
      <Route path="*" element={<Navigate to="/dates" replace />} />
    </Routes>
  )
}
