import { useEffect } from 'react'
import { Image, StyleSheet, View } from 'react-native'
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import { fontFamily, fontSize, spring } from './tokens'

/**
 * What is on screen while the database migrates and the typeface loads.
 *
 * It replaced a bare spinner, which made a fast app feel like a stalled one:
 * a spinner says "waiting", whereas a mark settling into place says "opening".
 * The work behind it is the same few hundred milliseconds either way.
 *
 * **The background is the native splash colour, not the theme canvas.** iOS
 * shows the static splash first and this takes over mid-launch; if the two
 * disagree the handoff is a visible flash of the wrong colour — most obviously
 * in light mode, where the app canvas is nearly white and the native splash is
 * near-black. Matching here makes the seam invisible, which is the entire
 * reason the seam is worth animating at all.
 *
 * The wordmark waits for `fontReady` rather than rendering immediately. It is
 * set in the display face, and that face is one of the things still loading —
 * drawing it early would show it in the system font and reflow the moment
 * Manrope arrived, which is the exact "cheap app" tell the shell already goes
 * out of its way to avoid. Waiting also makes it honest progress: the name
 * appearing means something real finished.
 *
 * Everything yields to Reduce Motion, where the mark is simply present.
 */

/** Must stay in step with `expo-splash-screen`'s backgroundColor in app.json. */
export const SPLASH_BACKGROUND = '#111827'

export function AnimatedSplash({ fontReady }: { fontReady: boolean }) {
  const reduced = useReducedMotion()
  const enter = useSharedValue(reduced ? 1 : 0)
  const breathe = useSharedValue(0)

  useEffect(() => {
    if (reduced) return

    enter.set(withSpring(1, spring.gentle))
    // Starts only after the mark has arrived, so the two never fight. The loop
    // is deliberately slow and shallow — it is a sign of life during a wait,
    // not an animation anyone should notice.
    breathe.set(
      withDelay(
        420,
        withRepeat(
          withSequence(
            withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }),
            withTiming(0, { duration: 1100, easing: Easing.inOut(Easing.quad) }),
          ),
          -1,
          false,
        ),
      ),
    )
  }, [reduced, enter, breathe])

  const markStyle = useAnimatedStyle(() => {
    const e = enter.get()
    return {
      opacity: e,
      transform: [
        // Lands from slightly below and under-size: the mark arrives rather
        // than appears.
        { translateY: interpolate(e, [0, 1], [14, 0]) },
        { scale: interpolate(e, [0, 1], [0.86, 1]) + breathe.get() * 0.02 },
      ],
    }
  })

  const word = useSharedValue(0)
  useEffect(() => {
    if (!fontReady) return
    word.set(reduced ? 1 : withTiming(1, { duration: 320, easing: Easing.out(Easing.quad) }))
  }, [fontReady, reduced, word])

  const wordStyle = useAnimatedStyle(() => ({
    opacity: word.get(),
    transform: [{ translateY: interpolate(word.get(), [0, 1], [8, 0]) }],
  }))

  return (
    <View style={styles.screen}>
      <Animated.View style={markStyle}>
        <Image
          source={require('../../assets/images/splash-icon.png')}
          style={styles.mark}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
        />
      </Animated.View>

      {fontReady ? (
        <Animated.Text style={[styles.word, wordStyle]} accessibilityRole="header">
          GetBill
        </Animated.Text>
      ) : (
        // Reserves the line so the mark does not jump upward when the name
        // arrives.
        <View style={styles.wordPlaceholder} />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: SPLASH_BACKGROUND,
    gap: 22,
  },
  mark: { width: 76, height: 71 },
  wordPlaceholder: { height: fontSize.title * 1.2 },
  word: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.title,
    letterSpacing: 0.5,
    color: '#FFFFFF',
  },
})
