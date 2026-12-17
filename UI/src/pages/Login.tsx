import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import {
  completeFirstRunSetup,
  DEFAULT_USERNAME,
  getAuthUser,
  homePathForUser,
  isAuthenticated,
  login,
  needsFirstRunSetup,
} from '../auth'

export default function Login() {
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [firstRun, setFirstRun] = useState(() => needsFirstRunSetup())

  if (isAuthenticated()) {
    return <Navigate to={homePathForUser(getAuthUser()?.username)} replace />
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!username.trim() || !password.trim()) {
      setError('Enter username and password')
      return
    }
    try {
      const user = login(username, password)
      navigate(homePathForUser(user.username), { replace: true })
    } catch {
      setError('Invalid username or password')
    }
  }

  const handleFirstRunSubmit = (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (password.length < 6) {
      setError('Password must be at least 6 characters')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match')
      return
    }
    try {
      completeFirstRunSetup(password)
      const user = login(DEFAULT_USERNAME, password)
      navigate(homePathForUser(user.username), { replace: true })
    } catch (err) {
      setError((err as Error).message)
      setFirstRun(needsFirstRunSetup())
    }
  }

  if (firstRun) {
    return (
      <div className="login-page">
        <form className="login-bar" onSubmit={handleFirstRunSubmit}>
          <p className="login-setup-hint">Set the admin password to finish setup</p>
          <input
            type="password"
            autoComplete="new-password"
            placeholder="New password"
            aria-label="New password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <input
            type="password"
            autoComplete="new-password"
            placeholder="Confirm password"
            aria-label="Confirm password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
          <button type="submit" className="login-icon-btn" aria-label="Set password" title="Set password">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M10 17l5-5-5-5"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M15 12H3"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M21 3v18"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </button>
          {error && <p className="login-error">{error}</p>}
        </form>
      </div>
    )
  }

  return (
    <div className="login-page">
      <form className="login-bar" onSubmit={handleSubmit}>
        <input
          type="text"
          autoComplete="username"
          placeholder="Username"
          aria-label="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        <input
          type="password"
          autoComplete="current-password"
          placeholder="Password"
          aria-label="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button type="submit" className="login-icon-btn" aria-label="Sign in" title="Sign in">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M10 17l5-5-5-5"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M15 12H3"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M21 3v18"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
        </button>
        {error && <p className="login-error">{error}</p>}
      </form>
    </div>
  )
}
