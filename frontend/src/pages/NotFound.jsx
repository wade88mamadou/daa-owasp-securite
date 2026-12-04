import { Link } from 'react-router'

export default function NotFound() {
  return (
    <section className="empty">
      <h1>Page introuvable</h1>
      <p>
        <Link to="/">Retour aux annonces</Link>
      </p>
    </section>
  )
}
