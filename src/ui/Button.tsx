import { ActivityIndicator, Pressable, StyleSheet, Text, type ViewStyle } from 'react-native'
import { colors, fontSize, fontWeight, MIN_TOUCH_TARGET, PRIMARY_CTA_HEIGHT, radius, spacing } from './theme'

type Variant = 'primary' | 'secondary' | 'accent' | 'danger'

type Props = {
  label: string
  onPress: () => void
  variant?: Variant
  /** Primary calls to action are taller than the minimum touch target. */
  emphasis?: 'normal' | 'cta'
  disabled?: boolean
  loading?: boolean
  accessibilityLabel?: string
  style?: ViewStyle
}

const backgroundFor: Record<Variant, { rest: string; pressed: string; text: string }> = {
  primary: { rest: colors.primary, pressed: colors.primaryPressed, text: colors.textInverse },
  accent: { rest: colors.accent, pressed: colors.accentPressed, text: colors.textInverse },
  secondary: { rest: colors.surface, pressed: colors.surfaceSunken, text: colors.text },
  danger: { rest: colors.danger, pressed: '#991B1B', text: colors.textInverse },
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  emphasis = 'normal',
  disabled = false,
  loading = false,
  accessibilityLabel,
  style,
}: Props) {
  const palette = backgroundFor[variant]
  const isInactive = disabled || loading

  return (
    <Pressable
      onPress={onPress}
      disabled={isInactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isInactive, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        emphasis === 'cta' && styles.cta,
        { backgroundColor: pressed ? palette.pressed : palette.rest },
        variant === 'secondary' && styles.secondaryBorder,
        isInactive && styles.inactive,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.text} />
      ) : (
        <Text
          style={[
            styles.label,
            emphasis === 'cta' && styles.ctaLabel,
            { color: palette.text },
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cta: {
    minHeight: PRIMARY_CTA_HEIGHT,
  },
  secondaryBorder: {
    borderWidth: 1,
    borderColor: colors.border,
  },
  inactive: {
    opacity: 0.5,
  },
  label: {
    fontSize: fontSize.bodyLarge,
    fontWeight: fontWeight.semibold,
  },
  ctaLabel: {
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
  },
})
