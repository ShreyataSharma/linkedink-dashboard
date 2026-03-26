import { useEffect, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import styles from './Navbar.module.css'

export default function Navbar() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setEmail(data.session?.user?.email || '')
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_e, s) => {
      setEmail(s?.user?.email || '')
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  async function handleLogout() {
    await supabase.auth.signOut()
    navigate('/login')
  }

  return (
    <nav className={styles.nav}>
      <div className={styles.logo}>LinkedInk</div>
      <div className={styles.links}>
        <NavLink to="/dashboard"  data-nav="dashboard"  className={({ isActive }) => isActive ? styles.active : ''}>Dashboard</NavLink>
        <NavLink to="/kanban"     data-nav="kanban"     className={({ isActive }) => isActive ? styles.active : ''}>Kanban</NavLink>
        <NavLink to="/analytics"  data-nav="analytics"  className={({ isActive }) => isActive ? styles.active : ''}>Analytics</NavLink>
        <NavLink to="/profile"    data-nav="profile"    className={({ isActive }) => isActive ? styles.active : ''}>Profile</NavLink>
      </div>
      <div className={styles.right}>
        {email && <span className={styles.email}>{email}</span>}
        <button className={styles.logout} onClick={handleLogout}>Log out</button>
      </div>
    </nav>
  )
}
