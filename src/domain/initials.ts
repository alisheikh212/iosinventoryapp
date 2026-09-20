/**
 * Initials for an avatar.
 *
 * Pure and in the domain rather than beside the component that draws it,
 * because it is string handling with edge cases worth testing and the
 * component cannot be imported under Jest — it pulls in vector-icons, which
 * needs the Expo asset runtime.
 */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return '—'

  // First and last word rather than the first two letters, so "Gary O'Neill"
  // gives GO and not GA, and a middle name does not displace the surname.
  const first = words[0][0] ?? ''
  const last = words.length > 1 ? (words[words.length - 1][0] ?? '') : ''
  return (first + last).toUpperCase()
}
