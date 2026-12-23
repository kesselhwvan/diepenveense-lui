import { Navigate, Route, Routes } from 'react-router'
import { AddExpensePage } from './AddExpensePage'
import { NewTripPage } from './NewTripPage'
import { TripPage } from './TripPage'
import { TripsPage } from './TripsPage'

export function ExpensesFeature() {
  return (
    <Routes>
      <Route index element={<TripsPage />} />
      <Route path="new" element={<NewTripPage />} />
      <Route path=":tripId" element={<TripPage />} />
      <Route path=":tripId/add" element={<AddExpensePage />} />
      <Route path="*" element={<Navigate to="/expenses" replace />} />
    </Routes>
  )
}
