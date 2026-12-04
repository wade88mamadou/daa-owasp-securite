import { Link, NavLink, Navigate, Route, Routes, useNavigate } from 'react-router'
import { useAuth } from './useAuth.js'
import BaioSpace from './pages/BaioSpace.jsx'
import Login from './pages/Login.jsx'
import NotFound from './pages/NotFound.jsx'
import PostDetail from './pages/PostDetail.jsx'
import PostForm from './pages/PostForm.jsx'
import PostList from './pages/PostList.jsx'
import Register from './pages/Register.jsx'

// Réserve une page aux agents BAIO (confort d'affichage : l'API vérifie de toute façon le rôle)
function AgentOnly({ children }) {
  const { user, isAgent, loading } = useAuth()
  if (loading) return <p className="muted">Chargement…</p>
  if (!user) return <Navigate to="/connexion" replace />
  if (!isAgent) return <NotFound />
  return children
}

export default function App() {
  const { user, isAgent, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/')
  }

  return (
    <div className="layout">
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="brand">
            <span className="brand-mark">BAIO</span> Connect
          </Link>
          <nav className="nav">
            <NavLink to="/" end>
              Annonces
            </NavLink>
            {isAgent && <NavLink to="/baio">Espace BAIO</NavLink>}
            {user ? (
              <>
                <span className="nav-user">{user.fullName}</span>
                <button type="button" className="btn-link" onClick={handleLogout}>
                  Déconnexion
                </button>
              </>
            ) : (
              <>
                <NavLink to="/connexion">Connexion</NavLink>
                <NavLink to="/inscription" className="btn btn-small">
                  Inscription
                </NavLink>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="container main">
        <Routes>
          <Route path="/" element={<PostList />} />
          <Route path="/annonces/:id" element={<PostDetail />} />
          <Route path="/connexion" element={<Login />} />
          <Route path="/inscription" element={<Register />} />
          <Route
            path="/baio"
            element={
              <AgentOnly>
                <BaioSpace />
              </AgentOnly>
            }
          />
          <Route
            path="/baio/annonces/nouvelle"
            element={
              <AgentOnly>
                <PostForm />
              </AgentOnly>
            }
          />
          <Route
            path="/baio/annonces/:id/modifier"
            element={
              <AgentOnly>
                <PostForm />
              </AgentOnly>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>

      <footer className="site-footer">
        <div className="container">
          Bureau d'Accueil, d'Information et d'Orientation – Université Alioune Diop de Bambey
        </div>
      </footer>
    </div>
  )
}
