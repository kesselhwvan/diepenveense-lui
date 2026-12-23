import { Navigate, Route, Routes } from 'react-router'
import { EditTripPage } from './EditTripPage'
import { ExpensePage } from './ExpensePage'
import { NewTripPage } from './NewTripPage'
import { SettlePage } from './SettlePage'
import { TripPage } from './TripPage'
import { TripsPage } from './TripsPage'

export function ExpensesFeature() {
  return (
    <Routes>
      <Route index element={<TripsPage />} />
      <Route path="new" element={<NewTripPage />} />
      <Route path=":tripId" element={<TripPage />} />
      <Route path=":tripId/edit" element={<EditTripPage />} />
      <Route path=":tripId/settle" element={<SettlePage />} />
      <Route path=":tripId/add" element={<ExpensePage />} />
      <Route path=":tripId/expense/:expenseId" element={<ExpensePage />} />
      <Route path="*" element={<Navigate to="/expenses" replace />} />
    </Routes>
  )
}
