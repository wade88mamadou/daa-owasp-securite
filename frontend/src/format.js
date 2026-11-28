// Rubriques du bulletin « Portail des opportunités » du BAIO (énumération Category du contrat)
export const CATEGORIES = [
  { value: 'ACTUALITE', label: 'Actualités' },
  { value: 'CONCOURS', label: 'Concours' },
  { value: 'BOURSE_ETUDES', label: "Bourses d'études" },
  { value: 'BOURSE_RECHERCHE', label: 'Bourses de recherche' },
  { value: 'STAGE', label: 'Stages' },
  { value: 'ENTREPRENEURIAT', label: 'Entrepreneuriat' },
  { value: 'LEADERSHIP', label: 'Leadership' },
  { value: 'EVENEMENT', label: 'Événements' },
]

export function categoryLabel(value) {
  return CATEGORIES.find((c) => c.value === value)?.label ?? value
}

const dateFormat = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
const dateTimeFormat = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

// Une date « AAAA-MM-JJ » est lue à midi pour éviter un décalage d'un jour selon le fuseau
export function formatDate(isoDate) {
  if (!isoDate) return ''
  return dateFormat.format(new Date(`${isoDate}T12:00:00`))
}

export function formatDateTime(isoDateTime) {
  return isoDateTime ? dateTimeFormat.format(new Date(isoDateTime)) : ''
}

export function daysLeft(isoDate) {
  if (!isoDate) return null
  const end = new Date(`${isoDate}T23:59:59`)
  return Math.ceil((end - Date.now()) / 86_400_000)
}
