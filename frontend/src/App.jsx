import { useEffect, useState } from 'react'

// Squelette minimal : vérifie que le frontend joint l'API (GET /api/health, cf. docs/api/openapi.yaml).
// Les pages (annonces, questions) et la sécurité frontend (CSP, SRI, DOMPurify) arrivent dans les prochaines PR.
export default function App() {
  const [status, setStatus] = useState('vérification…')

  useEffect(() => {
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
      .then((data) => setStatus(data.status === 'UP' ? 'API disponible' : 'API dégradée'))
      .catch(() => setStatus('API injoignable'))
  }, [])

  return (
    <main>
      <h1>BAIO Connect</h1>
      <p>Les opportunités du BAIO de l'Université Alioune Diop, et vos questions.</p>
      <p>
        État : <span data-testid="api-status">{status}</span>
      </p>
    </main>
  )
}
