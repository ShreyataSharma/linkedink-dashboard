import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

import Navbar from './components/Navbar'
import ProtectedRoute from './components/ProtectedRoute'

import Signup from './pages/Signup'
import Login from './pages/Login'
import Onboarding from './pages/Onboarding'
import Dashboard from './pages/Dashboard'
import Kanban from './pages/Kanban'
import ContactDetail from './pages/ContactDetail'
import Analytics from './pages/Analytics'
import Profile from './pages/Profile'

const HIDE_NAV = ['/login', '/signup', '/onboarding']

function NavbarWrapper() {
  const location = useLocation()
  const hide = HIDE_NAV.some(p => location.pathname.startsWith(p))
  if (hide) return null
  return <Navbar />
}

function AppRoutes({ session }) {
  return (
    <>
      <NavbarWrapper />
      <Routes>
        <Route path="/signup" element={<Signup />} />
        <Route path="/login" element={<Login />} />

        <Route path="/onboarding" element={<ProtectedRoute><Onboarding /></ProtectedRoute>} />
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/kanban" element={<ProtectedRoute><Kanban /></ProtectedRoute>} />
        <Route path="/contacts/:id" element={<ProtectedRoute><ContactDetail /></ProtectedRoute>} />
        <Route path="/analytics" element={<ProtectedRoute><Analytics /></ProtectedRoute>} />
        <Route path="/profile"   element={<ProtectedRoute><Profile /></ProtectedRoute>} />

        <Route path="/" element={session
          ? (localStorage.getItem('linkedink_dashboard_tutorial_complete') === 'true'
              ? <Navigate to="/dashboard" replace />
              : <Navigate to="/onboarding" replace />)
          : <Navigate to="/login" replace />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}

export default function App() {
  const [session, setSession] = useState(undefined)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: listener } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => listener.subscription.unsubscribe()
  }, [])

  if (session === undefined) return null

  return (
    <BrowserRouter>
      <AppRoutes session={session} />
    </BrowserRouter>
  )
}
