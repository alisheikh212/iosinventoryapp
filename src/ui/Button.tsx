import { ActivityIndicator, StyleSheet, Text, View, type ViewStyle } from 'react-native'
import { useTheme } from './ThemeProvider'
import { PressableScale } from './motion'
import {
  fontFamily,
  fontSize,
  MIN_TOUCH_TARGET,
  PRIMARY_CTA_HEIGHT,
  radius,
  spacing,
} from './tokens'

/**
 * Buttons.
 *
 * Pill-shaped, because a fully rounded action is the clearest "this is
 * tappable" signal at arm's length and it is the shape the soft-modern register
 * is built on. Every one compresses under a thumb, which on a phone held in one
 * oily hand is often the only confirmation the tap registered at all.
 */

type Variant = 'primary' | 'secondary' | 'accent' | 'danger' | 'ghost'

type Props = {
  label: string
  onPress: () => void
  variant?: Variant
  /** `cta` is the one action a screen exists for — taller and heavier. */
  emphasis?: 'normal' | 'cta'
  disabled?: boolean
  loading?: boolean
  /** Sits inline with siblings rather than filling the width. */
  inline?: boolean
  style?: ViewStyle
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  emphasis = 'normal',
  disabled = false,
  loading = false,
  inline = false,
  style,
}: Props) {
  const { colors, elevation } = useTheme()
  const isInactive = disabled || loading
  const isCta = emphasis === 'cta'

  const tones: Record<Variant, { background: string; text: string; border?: string }> = {
    primary: { background: colors.primary, text: colors.textInverse },
    accent: { background: colors.accent, text: '#FFFFFF' },
    danger: { background: colors.danger, text: '#FFFFFF' },
    secondary: {
      background: colors.surfaceSunken,
      text: colors.text,
    },
    ghost: { background: 'transparent', text: colors.accentText },
  }
  const tone = tones[variant]

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled: isInactive, busy: loading }}
      accessibilityLabel={label}
      disabled={isInactive}
      onPress={onPress}
      scaleTo={isCta ? 0.975 : 0.96}
      style={[
        styles.button,
        { backgroundColor: tone.background },
        isCta && styles.cta,
        // Only the loud actions float; a secondary button that casts a shadow
        // competes with the card it is sitting on.
        (variant === 'primary' || variant === 'accent' || variant === 'danger') &&
          !isInactive &&
          elevation(isCta ? 2 : 1),
        tone.border ? { borderWidth: 1.5, borderColor: tone.border } : null,
        inline && styles.inline,
        isInactive && styles.inactive,
        style,
      ]}
    >
      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator color={tone.text} />
        ) : (
          <Text
            style={[
              styles.label,
              { color: tone.text },
              isCta && styles.ctaLabel,
            ]}
            numberOfLines={1}
          >
            {label}
          </Text>
        )}
      </View>
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  button: {
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.pill,
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
  },
  cta: { minHeight: PRIMARY_CTA_HEIGHT },
  inline: { alignSelf: 'flex-start' },
  inactive: { opacity: 0.45 },
  content: { alignItems: 'center', justifyContent: 'center', flexDirection: 'row' },
  label: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
    letterSpacing: 0.2,
  },
  ctaLabel: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.bodyLarge,
    letterSpacing: 0.6,
  },
})
