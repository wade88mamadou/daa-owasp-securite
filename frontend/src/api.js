// Client de l'API BAIO Connect (contrat : docs/api/openapi.yaml).
// Les appels partent vers /api sur la même origine : le cookie de session HttpOnly est envoyé
// automatiquement par le navigateur, et aucun jeton n'est jamais stocké en JavaScript.

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

// --- Protection CSRF (sujet B, back-2) ---
// Le serveur dépose un jeton aléatoire dans le cookie XSRF-TOKEN. Seul un script de NOTRE origine peut le
// lire : on le recopie dans l'en-tête X-XSRF-TOKEN de chaque écriture. Un site pirate ne peut pas en faire autant.
const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

function readCsrfCookie() {
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/)
  return match ? decodeURIComponent(match[1]) : null
}

async function csrfToken({ refresh = false } = {}) {
  if (!refresh) {
    const token = readCsrfCookie()
    if (token) return token
  }
  // Le cookie n'existe pas encore (premier passage, ou après une déconnexion) : on le demande au serveur
  await fetch('/api/auth/csrf', { credentials: 'same-origin' })
  return readCsrfCookie()
}

async function send(method, path, body, { refreshCsrf = false } = {}) {
  const options = {
    method,
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
  }
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json'
    options.body = JSON.stringify(body)
  }
  if (UNSAFE_METHODS.has(method)) {
    const token = await csrfToken({ refresh: refreshCsrf })
    if (token) options.headers['X-XSRF-TOKEN'] = token
  }
  return fetch(path, options)
}

async function request(method, path, body) {
  let response
  try {
    response = await send(method, path, body)
    // Jeton périmé (session expirée, serveur redémarré) : on en redemande un et on réessaie une seule fois
    if (response.status === 403 && UNSAFE_METHODS.has(method)) {
      const data = await response.clone().json().catch(() => null)
      if (data?.message?.includes('CSRF')) {
        response = await send(method, path, body, { refreshCsrf: true })
      }
    }
  } catch {
    throw new ApiError(0, 'Serveur injoignable. Vérifiez votre connexion.')
  }

  if (response.status === 204) return null
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    throw new ApiError(response.status, data?.message || 'Une erreur est survenue')
  }
  return data
}

export const api = {
  // Authentification
  me: () => request('GET', '/api/auth/me'),
  login: (email, password) => request('POST', '/api/auth/login', { email, password }),
  register: (email, password, fullName) => request('POST', '/api/auth/register', { email, password, fullName }),
  logout: () => request('POST', '/api/auth/logout'),

  // Annonces
  listPosts: ({ category, q, page = 0, size = 10 } = {}) => {
    const params = new URLSearchParams({ page: String(page), size: String(size) })
    if (category) params.set('category', category)
    if (q) params.set('q', q)
    return request('GET', `/api/posts?${params}`)
  },
  getPost: (id) => request('GET', `/api/posts/${encodeURIComponent(id)}`),
  createPost: (post) => request('POST', '/api/posts', post),
  updatePost: (id, post) => request('PUT', `/api/posts/${encodeURIComponent(id)}`, post),
  archivePost: (id) => request('DELETE', `/api/posts/${encodeURIComponent(id)}`),

  // Questions et commentaires
  listComments: (postId) => request('GET', `/api/posts/${encodeURIComponent(postId)}/comments`),
  createComment: (postId, content) =>
    request('POST', `/api/posts/${encodeURIComponent(postId)}/comments`, { content }),
  editComment: (id, content) => request('PUT', `/api/comments/${encodeURIComponent(id)}`, { content }),
  deleteComment: (id) => request('DELETE', `/api/comments/${encodeURIComponent(id)}`),
}
