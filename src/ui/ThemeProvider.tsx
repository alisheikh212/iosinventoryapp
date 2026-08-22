import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { useColorScheme } from 'react-native'
import {
  darkPalette,
  elevation as elevationFor,
  lightPalette,
  type Elevation,
  type Palette,
} from './tokens'

/**
 * Supplies the active palette.
 *
 * Colour is the only token group that changes with the theme — spacing, radius,
 * type and motion are imported directly, because threading constants that never
 * vary through a context just makes every component noisier.
 */

export type Theme = {
  colors: Palette
  isDark: boolean
  /** Shadow spec for a given depth, already tuned for the active theme. */
  elevation: (level: 0 | 1 | 2 | 3) => Elevation
}

const ThemeContext = createContext<Theme | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const scheme = useColorScheme()
  const isDark = scheme === 'dark'

  const theme = useMemo<Theme>(() => {
    const colors = isDark ? darkPalette : lightPalette
    return { colors, isDark, elevation: (level) => elevationFor(colors, level) }
  }, [isDark])

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext)
  if (!theme) {
    throw new Error('useTheme must be used inside ThemeProvider')
  }
  return theme
}
