import { useEffect, useState, type ReactNode } from 'react'
import {
  AccessibilityInfo,
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import Animated, {
  Easing,
  FadeIn,
  interpolate,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  withTiming,
  runOnJS,
  type SharedValue,
} from 'react-native-reanimated'
import { duration, spring } from './tokens'

/**
 * Motion primitives.
 *
 * Everything here runs on Reanimated's UI thread, so a slow render or a SQLite
 * read on the JS thread cannot stutter an animation — which matters on the
 * older iPhones a lot of this audience carries.
 *
 * All of it yields to "Reduce Motion". That is not a nicety: vestibular
 * disorders are common, and an app that a user physically cannot look at is
 * worse than a static one.
 */

/** Tracks the OS "Reduce Motion" switch, live. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false)

  useEffect(() => {
    let active = true
    AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (active) setReduced(value)
    })
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced)
    return () => {
      active = false
      subscription.remove()
    }
  }, [])

  return reduced
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

/**
 * A pressable that compresses under a thumb.
 *
 * The scale is small on purpose. At 56pt and up, a 4% squeeze reads as the
 * surface giving way; anything more looks like the button is running away from
 * the finger.
 *
 * The style lands on the pressable itself rather than on an inner wrapper. It
 * used to wrap an animated child, which meant layout styles never reached the
 * element the parent was laying out: a `flex: 1` on two side-by-side options
 * silently did nothing and they overlapped instead of splitting the row.
 */
export function PressableScale({
  children,
  style,
  scaleTo = 0.96,
  disabled,
  ...rest
}: PressableProps & {
  children: ReactNode
  style?: StyleProp<ViewStyle>
  scaleTo?: number
}) {
  const pressed = useSharedValue(0)
  const reduced = useReducedMotion()

  const animated = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(pressed.value, [0, 1], [1, scaleTo]) }],
    opacity: interpolate(pressed.value, [0, 1], [1, 0.92]),
  }))

  return (
    <AnimatedPressable
      disabled={disabled}
      onPressIn={() => {
        pressed.set(reduced ? 0 : withSpring(1, spring.gentle))
      }}
      onPressOut={() => {
        pressed.set(withSpring(0, spring.gentle))
      }}
      style={[style, animated]}
      {...rest}
    >
      {children}
    </AnimatedPressable>
  )
}

/**
 * Entrance for list items, staggered by index.
 *
 * Capped at eight steps: past that the last row in a long list would wait most
 * of a second to appear, which stops reading as polish and starts reading as
 * lag.
 */
export function Entrance({
  children,
  index = 0,
  style,
}: {
  children: ReactNode
  index?: number
  style?: StyleProp<ViewStyle>
}) {
  const reduced = useReducedMotion()
  const progress = useSharedValue(reduced ? 1 : 0)

  useEffect(() => {
    if (reduced) {
      progress.set(1)
      return
    }
    const timer = setTimeout(() => {
      progress.set(withSpring(1, spring.snappy))
    }, Math.min(index, 8) * 45)
    return () => clearTimeout(timer)
  }, [index, progress, reduced])

  const animated = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: interpolate(progress.value, [0, 1], [14, 0]) }],
  }))

  return <Animated.View style={[style, animated]}>{children}</Animated.View>
}

/** Fade for content that appears without a position change. */
export function FadeInView({
  children,
  style,
}: {
  children: ReactNode
  style?: StyleProp<ViewStyle>
}) {
  const reduced = useReducedMotion()
  return (
    <Animated.View entering={reduced ? undefined : FadeIn.duration(duration.base)} style={style}>
      {children}
    </Animated.View>
  )
}

/**
 * Drives a numeric value towards a target, reporting each frame to JS.
 *
 * The interpolation runs on the UI thread; only the formatted string crosses
 * back, roughly sixty times over a quarter-second. Formatting stays in JS
 * deliberately — `Intl` is not worklet-safe, and a hand-rolled worklet
 * formatter would be a second money-formatting implementation, which is exactly
 * the kind of duplication that eventually disagrees with the invoice.
 */
export function useCountUp(target: number, enabled = true): number {
  const [shown, setShown] = useState(target)
  const value: SharedValue<number> = useSharedValue(target)
  const reduced = useReducedMotion()

  useEffect(() => {
    // No setState here: the derived value below pushes every frame back to JS,
    // and the disabled path returns `target` directly rather than the animated
    // copy, so there is nothing for an effect to correct.
    if (!enabled || reduced) {
      value.set(target)
      return
    }
    value.set(
      withTiming(target, { duration: duration.base, easing: Easing.out(Easing.cubic) }),
    )
  }, [target, enabled, reduced, value])

  useDerivedValue(() => {
    runOnJS(setShown)(Math.round(value.get()))
  }, [value])

  return enabled && !reduced ? shown : target
}
