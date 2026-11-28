import { createContext, useContext } from 'react'

export const AuthContext = createContext(null)

// Accès à l'utilisateur connecté depuis n'importe quel composant
export function useAuth() {
  return useContext(AuthContext)
}
