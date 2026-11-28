// Client de l'API BAIO Connect (contrat : docs/api/openapi.yaml).
// Les appels partent vers /api sur la même origine : le cookie de session HttpOnly est envoyé
// automatiquement par le navigateur, et aucun jeton n'est jamais stocké en JavaScript.

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

async function request(method, path, body) {
  const options = {
    method,
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
  }
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json'
    options.body = JSON.stringify(body)
  }
  // Phase 5 (S8) : ajouter ici l'en-tête X-XSRF-TOKEN pour les requêtes POST, PUT et DELETE.

  let response
  try {
    response = await fetch(path, options)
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
