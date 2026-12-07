import { useEffect, useState } from 'react'
import Login from './components/Login'
import Room from './components/Room'
import { useCollab } from './hooks/useCollab'
import { userById } from './lib/roles'

// sessionStorage is per-tab, so each browser tab can be a different signed-in user.
const loadUser = () => userById(sessionStorage.getItem('cs_user') || '')

function Workspace({ user, onLogout, theme, onTheme }) {
  const ctx = useCollab(user)
  if (!ctx) return <div className="loading">Loading document…</div>
  return <Room ctx={ctx} user={user} onLogout={onLogout} theme={theme} onTheme={onTheme} />
}

export default function App() {
  const [user, setUser] = useState(loadUser)
  const [theme, setTheme] = useState(() => localStorage.getItem('cs_theme') || 'light')

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('cs_theme', theme)
  }, [theme])

  const login = (u) => {
    sessionStorage.setItem('cs_user', u.id)
    setUser(u)
  }
  const logout = () => {
    sessionStorage.removeItem('cs_user')
    setUser(null)
  }

  if (!user) return <Login onLogin={login} />
  return (
    <Workspace
      key={user.id}
      user={user}
      onLogout={logout}
      theme={theme}
      onTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
    />
  )
}
