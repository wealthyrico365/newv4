'use client'

import { useState, useEffect } from 'react'

export default function SettingsPage() {
  // Auth state
  const [loggedIn, setLoggedIn] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')

  // Settings state
  const [enabled, setEnabled] = useState(true)
  const [loading, setLoading] = useState(false)
  const [saveMsg, setSaveMsg] = useState('')

  // Load current status on mount
  useEffect(() => {
    if (loggedIn) {
      fetch('/api/settings')
        .then(r => r.json())
        .then(data => setEnabled(data.enabled))
    }
  }, [loggedIn])

  function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    if (username === 'user' && password === '1234') {
      setLoggedIn(true)
      setLoginError('')
    } else {
      setLoginError('Invalid credentials')
    }
  }

  async function handleToggle() {
    setLoading(true)
    setSaveMsg('')
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'user', password: '1234', enabled: !enabled })
    })
    const data = await res.json()
    if (res.ok) {
      setEnabled(data.enabled)
      setSaveMsg(data.enabled ? '✅ Notifications enabled' : '🔕 Notifications disabled')
    } else {
      setSaveMsg('❌ Error saving')
    }
    setLoading(false)
    setTimeout(() => setSaveMsg(''), 3000)
  }

  // ── LOGIN SCREEN ──────────────────────────────────────────────
  if (!loggedIn) {
    return (
      <div style={styles.page}>
        <div style={styles.card}>
          <div style={styles.iconWrap}>🔐</div>
          <h1 style={styles.title}>Settings</h1>
          <p style={styles.subtitle}>Login to manage notifications</p>
          <form onSubmit={handleLogin} style={styles.form}>
            <input
              style={styles.input}
              placeholder="Username"
              value={username}
              onChange={e => setUsername(e.target.value)}
              autoComplete="username"
            />
            <input
              style={styles.input}
              type="password"
              placeholder="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              autoComplete="current-password"
            />
            {loginError && <p style={styles.error}>{loginError}</p>}
            <button type="submit" style={styles.btn}>Login</button>
          </form>
        </div>
      </div>
    )
  }

  // ── SETTINGS SCREEN ───────────────────────────────────────────
  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.iconWrap}>⚙️</div>
        <h1 style={styles.title}>Settings</h1>
        <p style={styles.subtitle}>Visitor notification controls</p>

        <div style={styles.row}>
          <div>
            <p style={styles.label}>📍 Location Notifications</p>
            <p style={styles.hint}>
              {enabled ? 'Telegram alerts are active' : 'Telegram alerts are paused'}
            </p>
          </div>
          {/* Toggle switch */}
          <button
            onClick={handleToggle}
            disabled={loading}
            style={{
              ...styles.toggle,
              background: enabled ? '#22c55e' : '#374151',
            }}
            aria-label="Toggle notifications"
          >
            <span
              style={{
                ...styles.toggleKnob,
                transform: enabled ? 'translateX(26px)' : 'translateX(2px)',
              }}
            />
          </button>
        </div>

        {saveMsg && <p style={styles.saveMsg}>{saveMsg}</p>}

        <button
          style={{ ...styles.btn, marginTop: '2rem', background: '#374151', fontSize: '0.8rem' }}
          onClick={() => setLoggedIn(false)}
        >
          Logout
        </button>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'linear-gradient(135deg, #0f0f1a 0%, #1a1a2e 50%, #16213e 100%)',
    fontFamily: "'Inter', system-ui, sans-serif",
    padding: '1rem',
  },
  card: {
    background: 'rgba(255,255,255,0.05)',
    backdropFilter: 'blur(12px)',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: '1.5rem',
    padding: '2.5rem 2rem',
    width: '100%',
    maxWidth: '400px',
    textAlign: 'center',
    boxShadow: '0 25px 50px rgba(0,0,0,0.5)',
    color: '#f1f5f9',
  },
  iconWrap: {
    fontSize: '2.5rem',
    marginBottom: '0.75rem',
  },
  title: {
    margin: '0 0 0.25rem',
    fontSize: '1.6rem',
    fontWeight: 700,
    letterSpacing: '-0.02em',
  },
  subtitle: {
    margin: '0 0 1.75rem',
    color: '#94a3b8',
    fontSize: '0.875rem',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
  },
  input: {
    padding: '0.75rem 1rem',
    borderRadius: '0.75rem',
    border: '1px solid rgba(255,255,255,0.15)',
    background: 'rgba(255,255,255,0.07)',
    color: '#f1f5f9',
    fontSize: '0.95rem',
    outline: 'none',
  },
  error: {
    color: '#f87171',
    fontSize: '0.8rem',
    margin: 0,
  },
  btn: {
    padding: '0.75rem',
    borderRadius: '0.75rem',
    border: 'none',
    background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
    color: '#fff',
    fontWeight: 600,
    fontSize: '0.95rem',
    cursor: 'pointer',
    transition: 'opacity 0.2s',
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    background: 'rgba(255,255,255,0.06)',
    borderRadius: '1rem',
    padding: '1rem 1.25rem',
    textAlign: 'left',
    gap: '1rem',
  },
  label: {
    margin: '0 0 0.2rem',
    fontWeight: 600,
    fontSize: '0.95rem',
  },
  hint: {
    margin: 0,
    color: '#94a3b8',
    fontSize: '0.78rem',
  },
  toggle: {
    position: 'relative',
    width: '54px',
    height: '28px',
    borderRadius: '999px',
    border: 'none',
    cursor: 'pointer',
    flexShrink: 0,
    transition: 'background 0.3s',
    padding: 0,
  },
  toggleKnob: {
    position: 'absolute',
    top: '3px',
    width: '22px',
    height: '22px',
    borderRadius: '50%',
    background: '#fff',
    transition: 'transform 0.3s',
    boxShadow: '0 1px 4px rgba(0,0,0,0.4)',
    display: 'block',
  },
  saveMsg: {
    marginTop: '1rem',
    fontSize: '0.85rem',
    color: '#94a3b8',
  },
}
