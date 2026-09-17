import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useColorScheme } from 'react-native'
import { getSetting, setSetting } from '@/db/repositories/settingRepo'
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
 *
 * The mode is a stored preference rather than purely the system setting. The app
 * followed iOS automatically at first, which sounds correct and in practice
 * meant a user whose phone had always been in Light mode never discovered that
 * a dark theme existed at all. "Automatic" is still the default; the choice
 * simply became visible.
 */

export type ThemeMode = 'light' | 'dark' | 'automatic'

const MODE_KEY = 'theme_mode'

export type Theme = {
  colors: Palette
  isDark: boolean
  /** Shadow spec for a given depth, already tuned for the active theme. */
  elevation: (level: 0 | 1 | 2 | 3) => Elevation
  /** What the user chose, which may be 'automatic'. */
  mode: ThemeMode
  setMode: (mode: ThemeMode) => void
}

const ThemeContext = createContext<Theme | null>(null)

function readStoredMode(): ThemeMode {
  try {
    const stored = getSetting(MODE_KEY)
    return stored === 'light' || stored === 'dark' ? stored : 'automatic'
  } catch {
    // The provider mounts alongside the migration runner, so a read can land
    // before the settings table exists. Automatic is the right fallback.
    return 'automatic'
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const scheme = useColorScheme()
  const [mode, setModeState] = useState<ThemeMode>(readStoredMode)

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next)
    try {
      setSetting(MODE_KEY, next)
    } catch {
      // A preference that fails to persist is a small loss; refusing to switch
      // the theme in front of the user would be a larger one.
    }
  }, [])

  const isDark = mode === 'automatic' ? scheme === 'dark' : mode === 'dark'

  const theme = useMemo<Theme>(() => {
    const colors = isDark ? darkPalette : lightPalette
    return {
      colors,
      isDark,
      elevation: (level) => elevationFor(colors, level),
      mode,
      setMode,
    }
  }, [isDark, mode, setMode])

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext)
  if (!theme) {
    throw new Error('useTheme must be used inside ThemeProvider')
  }
  return theme
}
