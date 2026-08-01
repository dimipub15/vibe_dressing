import { Navigate, Route, BrowserRouter, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import AddItemScreen from './screens/AddItemScreen'
import AgendaScreen from './screens/AgendaScreen'
import AuthScreen from './screens/AuthScreen'
import DressingScreen from './screens/DressingScreen'
import HistoryScreen from './screens/HistoryScreen'
import SuggestionScreen from './screens/SuggestionScreen'
import TodayScreen from './screens/TodayScreen'

function Root() {
  const { user, loading } = useAuth()
  if (loading) return null
  return <Navigate to={user ? '/journee' : '/login'} replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route path="/" element={<Root />} />
            <Route path="/login" element={<AuthScreen />} />
            <Route
              path="/journee"
              element={
                <ProtectedRoute>
                  <TodayScreen />
                </ProtectedRoute>
              }
            />
            <Route
              path="/agenda"
              element={
                <ProtectedRoute>
                  <AgendaScreen />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dressing"
              element={
                <ProtectedRoute>
                  <DressingScreen />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dressing/ajouter"
              element={
                <ProtectedRoute>
                  <AddItemScreen />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dressing/:id/modifier"
              element={
                <ProtectedRoute>
                  <AddItemScreen />
                </ProtectedRoute>
              }
            />
            <Route
              path="/suggestion"
              element={
                <ProtectedRoute>
                  <SuggestionScreen />
                </ProtectedRoute>
              }
            />
            <Route
              path="/historique"
              element={
                <ProtectedRoute>
                  <HistoryScreen />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
