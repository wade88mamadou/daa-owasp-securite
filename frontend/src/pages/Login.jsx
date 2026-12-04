import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../useAuth.js'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setSending(true)
    setError('')
    try {
      const user = await login(email, password)
      navigate(user.role === 'AGENT' ? '/baio' : '/', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setSending(false)
    }
  }

  return (
    <section className="card auth-card">
      <h1>Connexion</h1>
      {location.state?.registered && (
        <p className="alert alert-success">Compte créé. Vous pouvez maintenant vous connecter.</p>
      )}
      <form onSubmit={submit} className="form">
        <label htmlFor="email">E-mail</label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <label htmlFor="password">Mot de passe</label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && <p className="alert alert-error">{error}</p>}
        <button type="submit" className="btn" disabled={sending}>
          {sending ? 'Connexion…' : 'Se connecter'}
        </button>
      </form>
      <p className="muted">
        Pas encore de compte ? <Link to="/inscription">Inscrivez-vous</Link>
      </p>
    </section>
  )
}
