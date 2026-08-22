import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Appearance, ScrollView, StyleSheet, Text, View } from 'react-native'
import { logError } from '@/log'
import { Button } from './Button'
import { lightPalette, darkPalette, fontFamily, fontSize, spacing } from './tokens'

/**
 * The last line of defence against a render crash.
 *
 * Without this, one bad value in one component gives a mobile mechanic a white
 * screen on a driveway with a finished job in the app and no way back. The
 * database is the source of truth and every field is written on blur, so
 * nothing is actually lost — but the user cannot know that from a blank
 * screen. Saying so, out loud, is most of the job here.
 *
 * "Try again" remounts the subtree rather than reloading: if the failure was a
 * transient render, the user is back where they were with their work intact.
 */

type Props = { children: ReactNode }
type State = { error: Error | null }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Scrubbed on the way in — a component stack can carry rendered values,
    // and rendered values are customer names (docs/PRD.md §11).
    logError('ui', 'render failed', error, {
      hasComponentStack: Boolean(info.componentStack),
    })
  }

  render() {
    if (!this.state.error) return this.props.children

    // Reads the palette directly rather than through useTheme: this boundary
    // sits above the provider so that a crash *inside* the provider still lands
    // on a readable screen instead of a second error.
    const colors = Appearance.getColorScheme() === 'dark' ? darkPalette : lightPalette

    return (
      <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={[styles.title, { color: colors.text }]}>Something went wrong</Text>
          <Text style={[styles.body, { color: colors.textMuted }]}>
            Your work is safe. Jobs are saved to this phone as you type, so nothing you
            entered has been lost.
          </Text>
          <Text style={[styles.body, { color: colors.textMuted }]}>
            Try again below. If this screen keeps coming back, close the app and reopen
            it — your jobs will still be there.
          </Text>
          <Button
            label="Try again"
            emphasis="cta"
            onPress={() => this.setState({ error: null })}
          />
        </ScrollView>
      </View>
    )
  }
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.xxl,
    gap: spacing.lg,
  },
  title: { fontFamily: fontFamily.display, fontSize: fontSize.heading, letterSpacing: -0.5 },
  body: { fontSize: fontSize.body, lineHeight: 24 },
})
