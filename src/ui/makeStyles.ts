import { useMemo } from 'react'
import { StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native'
import { useTheme } from './ThemeProvider'
import type { Palette } from './tokens'

/**
 * Builds a stylesheet from the active palette.
 *
 * `StyleSheet.create` runs at module scope, which was fine when there was one
 * hard-coded palette and is wrong now that colour follows the phone. The
 * alternative — lifting every coloured rule into an inline array at the call
 * site — turns readable stylesheets into noise.
 *
 * This keeps the stylesheet where it was and simply defers it:
 *
 *     const useStyles = makeStyles((colors) => ({
 *       card: { backgroundColor: colors.surface },
 *     }))
 *
 *     function Screen() {
 *       const styles = useStyles()
 *     }
 *
 * Memoised on the palette, so a re-render does not rebuild the sheet and a
 * theme change does.
 */
type Styles = Record<string, ViewStyle | TextStyle | ImageStyle>

export function makeStyles<T extends Styles>(factory: (colors: Palette) => T): () => T {
  return function useStyles(): T {
    const { colors } = useTheme()
    return useMemo(() => StyleSheet.create(factory(colors)), [colors])
  }
}
