import { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from './api.js'
import { AuthContext } from './useAuth.js'

// L'état de connexion vient toujours du serveur (GET /api/auth/me).
// Le rôle sert uniquement à afficher ou masquer des boutons : c'est l'API qui décide des droits (A01).
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(() => {
    return api
      .me()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const value = useMemo(
    () => ({
      user,
      loading,
      isAgent: user?.role === 'AGENT',
      login: async (email, password) => {
        const logged = await api.login(email, password)
        setUser(logged)
        return logged
      },
      register: (email, password, fullName) => api.register(email, password, fullName),
      logout: async () => {
        await api.logout().catch(() => {})
        setUser(null)
      },
    }),
    [user, loading],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

