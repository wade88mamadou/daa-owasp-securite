import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App.jsx'
import { AuthProvider } from './auth.jsx'

const POST = {
  id: 1,
  title: 'Bourses d’excellence 2027',
  category: 'BOURSE_ETUDES',
  content: 'Description de la bourse',
  deadline: '2099-01-31',
  applyUrl: 'https://example.org/bourse',
  status: 'PUBLISHED',
  author: { id: 1, fullName: 'Agent BAIO', role: 'AGENT' },
  commentCount: 1,
  createdAt: '2026-11-28T10:00:00Z',
  updatedAt: '2026-11-28T10:00:00Z',
}

const json = (status, body) => ({ ok: status < 400, status, json: () => Promise.resolve(body) })

// Faux serveur : répond selon l'URL demandée
function mockApi({ user = null, post = POST, comments = [] } = {}) {
  vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
    if (url === '/api/auth/me') return Promise.resolve(user ? json(200, user) : json(401, { message: 'Connexion requise' }))
    if (url.startsWith('/api/posts?')) {
      return Promise.resolve(json(200, { content: [post], page: 0, size: 10, totalElements: 1, totalPages: 1 }))
    }
    if (url.endsWith('/comments')) return Promise.resolve(json(200, comments))
    if (url.startsWith('/api/posts/')) return Promise.resolve(json(200, post))
    return Promise.resolve(json(404, { message: 'Introuvable' }))
  })
}

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('BAIO Connect', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('affiche la liste des annonces', async () => {
    mockApi()
    renderAt('/')
    expect(await screen.findByText('Bourses d’excellence 2027')).toBeTruthy()
    expect(screen.getByText('1 question')).toBeTruthy()
  })

  it('affiche une charge XSS comme du texte, sans créer de balise (A05)', async () => {
    const payload = '<img src=x onerror="alert(1)">'
    mockApi({
      comments: [
        {
          id: 7,
          content: payload,
          official: false,
          author: { id: 2, fullName: 'Pirate', role: 'STUDENT' },
          createdAt: '2026-11-28T11:00:00Z',
        },
      ],
    })
    const { container } = renderAt('/annonces/1')
    expect(await screen.findByText(payload)).toBeTruthy()
    expect(container.querySelector('.comment img')).toBeNull()
  })

  it('n’affiche pas un lien de candidature javascript: (A05)', async () => {
    mockApi({ post: { ...POST, applyUrl: 'javascript:alert(1)' } })
    renderAt('/annonces/1')
    await screen.findByText('Description de la bourse')
    expect(screen.queryByText('Candidater')).toBeNull()
  })

  it('affiche le lien de candidature https', async () => {
    mockApi()
    renderAt('/annonces/1')
    const link = await screen.findByText('Candidater')
    expect(link.getAttribute('href')).toBe('https://example.org/bourse')
    expect(link.getAttribute('rel')).toContain('noopener')
  })

  it('marque la réponse d’un agent comme officielle', async () => {
    mockApi({
      comments: [
        {
          id: 8,
          content: 'Réponse du BAIO',
          official: true,
          author: { id: 1, fullName: 'Agent BAIO', role: 'AGENT' },
          createdAt: '2026-11-28T11:00:00Z',
        },
      ],
    })
    renderAt('/annonces/1')
    expect(await screen.findByText('Réponse officielle BAIO')).toBeTruthy()
  })

  it('invite un visiteur à se connecter pour poser une question', async () => {
    mockApi()
    renderAt('/annonces/1')
    expect(await screen.findByText('Connectez-vous')).toBeTruthy()
    expect(screen.queryByLabelText('Poser une question')).toBeNull()
  })

  it('redirige un visiteur qui ouvre l’espace BAIO vers la connexion', async () => {
    mockApi()
    renderAt('/baio')
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeTruthy()
  })

  it('refuse l’espace BAIO à un étudiant', async () => {
    mockApi({ user: { id: 2, email: 'awa@uadb.sn', fullName: 'Awa', role: 'STUDENT' } })
    renderAt('/baio')
    expect(await screen.findByText('Page introuvable')).toBeTruthy()
  })

  it('ouvre l’espace BAIO à un agent', async () => {
    mockApi({ user: { id: 1, email: 'agent@baio.sn', fullName: 'Agent BAIO', role: 'AGENT' } })
    renderAt('/baio')
    expect(await screen.findByRole('heading', { name: 'Espace BAIO' })).toBeTruthy()
  })
})
