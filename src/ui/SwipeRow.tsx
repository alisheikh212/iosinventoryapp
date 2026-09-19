import { useRef, type ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable'
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated'
import { useTheme } from './ThemeProvider'
import { fontFamily, fontSize, spacing } from './tokens'
import * as haptics from './haptics'

/**
 * A list row you can swipe to act on.
 *
 * The action lives behind the row rather than as a button on it, which is what
 * keeps a dense list readable: the row shows information, and the affordance
 * appears only when a thumb goes looking for it.
 *
 * Two details that decide whether this feels native or merely animated:
 *
 *   - **The label tracks the drag.** The icon and word slide with the finger
 *     instead of sitting pinned to the edge, so the panel reads as a thing
 *     being uncovered rather than a layer switched on underneath.
 *   - **A haptic fires once, at the point of no return.** Crossing the
 *     threshold is the moment the gesture's meaning changes, and confirming it
 *     through the thumb is why iOS swipe actions feel certain. Firing on every
 *     frame, or on release, both feel wrong in ways people notice without
 *     being able to name.
 */

type Action = {
  label: string
  icon: keyof typeof Ionicons.glyphMap
  /** Background of the revealed panel. */
  background: string
  onAct: () => void
}

export function SwipeRow({
  children,
  right,
  enabled = true,
}: {
  children: ReactNode
  right: Action | null
  enabled?: boolean
}) {
  const { colors } = useTheme()
  const row = useRef<SwipeableMethods | null>(null)
  if (!right || !enabled) return <>{children}</>

  return (
    <ReanimatedSwipeable
      friction={2}
      rightThreshold={44}
      overshootRight={false}
      onSwipeableWillOpen={haptics.threshold}
      ref={row}
      onSwipeableOpen={(direction: 'left' | 'right') => {
        if (direction !== 'right') return
        right.onAct()
        // Springs shut rather than leaving the panel open: the action is done,
        // and a row left hanging implies there is more to decide.
        row.current?.close()
      }}
      renderRightActions={(_progress, translation) => (
        <ActionPanel action={right} translation={translation} inverse={colors.textInverse} />
      )}
    >
      {children}
    </ReanimatedSwipeable>
  )
}

function ActionPanel({
  action,
  translation,
  inverse,
}: {
  action: Action
  translation: SharedValue<number>
  inverse: string
}) {
  // translation is negative for a right-side action; the panel is as wide as
  // the drag, and the content is centred inside whatever has been revealed.
  const style = useAnimatedStyle(() => ({ width: Math.max(0, -translation.get()) }))

  return (
    <Animated.View style={[styles.panel, { backgroundColor: action.background }, style]}>
      <View style={styles.panelInner}>
        <Ionicons name={action.icon} size={22} color={inverse} />
        <Text numberOfLines={1} style={[styles.panelLabel, { color: inverse }]}>
          {action.label}
        </Text>
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  panel: { justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  panelInner: { alignItems: 'center', gap: 4, paddingHorizontal: spacing.md, minWidth: 92 },
  panelLabel: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.micro,
    letterSpacing: 0.2,
  },
})
