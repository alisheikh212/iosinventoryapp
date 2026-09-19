import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, {
  useAnimatedProps,
  useDerivedValue,
  useReducedMotion,
  withTiming,
  Easing,
} from 'react-native-reanimated'
import Svg, { Line, Rect } from 'react-native-svg'
import type { Granularity, RevenueBucket } from '@/domain/earnings'
import { PressableScale } from '@/ui/motion'
import { useTheme } from '@/ui/ThemeProvider'
import * as haptics from '@/ui/haptics'
import { fontFamily, fontSize, spacing } from '@/ui/tokens'

/**
 * Invoiced vs paid, by period.
 *
 * **Form.** Paid money is a *subset* of invoiced money, not a separate series,
 * so this is part-to-whole rather than two bars side by side. Each bar is what
 * was billed; the solid portion is what has actually landed. Grouped bars
 * would imply the two are independent and invite reading the total as the sum
 * of both, which would double-count every paid invoice.
 *
 * **Colour.** The two regions are told apart by *fill density* — solid against
 * a flat tint — not by hue. Green-against-orange measures a ΔE of about 6–7
 * for deuteranopia, which is the unsafe band, and this audience is
 * overwhelmingly men, roughly one in twelve of whom has a red-green
 * deficiency. Colour reinforces an encoding that already works in greyscale
 * rather than carrying it.
 *
 * **Interaction.** Bars grow from the baseline when the data changes and
 * settle when a period is chosen, so switching Weekly/Monthly reads as the
 * same chart rearranging rather than a new one appearing. Unselected bars
 * recede rather than vanish — the comparison is the point of the chart, and
 * dropping it the moment you inspect one month would defeat it.
 *
 * The readout lives on the screen above, not in here. A chart that owns its
 * own headline figure forces every screen using it into the same layout, and
 * on Earnings that headline is the most important thing on the page.
 */

const CHART_HEIGHT = 168
const BAR_RADIUS = 5
/** Keeps a zero period visible as a baseline nub rather than nothing at all. */
const MIN_BAR_HEIGHT = 3

const AnimatedRect = Animated.createAnimatedComponent(Rect)

type Props = {
  buckets: RevenueBucket[]
  granularity: Granularity
  selected: number | null
  onSelect: (index: number | null) => void
}

export function RevenueChart({ buckets, granularity, selected, onSelect }: Props) {
  const { colors } = useTheme()
  const [width, setWidth] = useState(0)

  const peak = Math.max(...buckets.map((bucket) => bucket.invoicedMinor), 1)
  const slot = buckets.length > 0 ? width / buckets.length : 0
  const barWidth = Math.max(8, slot * 0.5)

  return (
    <View style={styles.container}>
      <View style={styles.plot} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 ? (
          <Svg width={width} height={CHART_HEIGHT}>
            {/* One recessive baseline. A full grid would out-weigh the data. */}
            <Line
              x1={0}
              y1={CHART_HEIGHT - 0.5}
              x2={width}
              y2={CHART_HEIGHT - 0.5}
              stroke={colors.border}
              strokeWidth={1}
            />
            {buckets.map((bucket, index) => (
              <Bar
                key={bucket.start.toISOString()}
                x={slot * index + slot / 2 - barWidth / 2}
                width={barWidth}
                value={bucket.invoicedMinor}
                peak={peak}
                fill={colors.chartTrack}
                dimmed={selected !== null && selected !== index}
              />
            ))}
            {buckets.map((bucket, index) => (
              <Bar
                key={`${bucket.start.toISOString()}-paid`}
                x={slot * index + slot / 2 - barWidth / 2}
                width={barWidth}
                value={bucket.paidMinor}
                peak={peak}
                fill={colors.success}
                dimmed={selected !== null && selected !== index}
              />
            ))}
          </Svg>
        ) : null}

        {/* Hit targets sit above the drawing and are wider than the bars,
            because a 12pt bar is not a 44pt touch target. */}
        <View style={styles.hits} pointerEvents="box-none">
          {buckets.map((bucket, index) => (
            <PressableScale
              key={`${bucket.start.toISOString()}-hit`}
              accessibilityRole="button"
              accessibilityState={{ selected: selected === index }}
              accessibilityLabel={`${bucket.label}, ${
                selected === index ? 'showing this period' : 'show this period'
              }`}
              onPress={() => {
                haptics.selection()
                onSelect(selected === index ? null : index)
              }}
              scaleTo={0.94}
              style={styles.hit}
            >
              <View style={styles.hitFill} />
            </PressableScale>
          ))}
        </View>
      </View>

      <View style={styles.axis}>
        {buckets.map((bucket, index) => (
          <Text
            key={`${bucket.start.toISOString()}-label`}
            numberOfLines={1}
            style={[
              styles.axisLabel,
              selected === index
                ? { color: colors.text, fontFamily: fontFamily.displaySemi }
                : { color: colors.textMuted },
            ]}
          >
            {bucket.axisLabel}
          </Text>
        ))}
      </View>

      {/* Two series, so a legend is always present — identity is never left to
          colour alone. */}
      <View style={styles.legend}>
        <Key colour={colors.success} label="Paid" />
        <Key colour={colors.chartTrack} label="Still owed" />
        <Text style={[styles.hint, { color: colors.textMuted }]}>
          Tap a {granularity === 'week' ? 'week' : 'month'}
        </Text>
      </View>
    </View>
  )
}

/**
 * One bar, animating its height.
 *
 * Animating `y` and `height` together is what makes it grow from the baseline
 * instead of scaling about its middle — an SVG rect has no transform origin to
 * set, so the growth has to be described by both edges moving in step.
 */
function Bar({
  x,
  width,
  value,
  peak,
  fill,
  dimmed,
}: {
  x: number
  width: number
  value: number
  peak: number
  fill: string
  dimmed: boolean
}) {
  const reduced = useReducedMotion()
  const target = value > 0 ? Math.max(MIN_BAR_HEIGHT, (value / peak) * (CHART_HEIGHT - 8)) : 0

  const height = useDerivedValue(() =>
    reduced ? target : withTiming(target, { duration: 420, easing: Easing.out(Easing.cubic) }),
  )
  const opacity = useDerivedValue(() =>
    reduced ? (dimmed ? 0.3 : 1) : withTiming(dimmed ? 0.3 : 1, { duration: 200 }),
  )

  const animated = useAnimatedProps(() => ({
    y: CHART_HEIGHT - height.get(),
    height: height.get(),
    opacity: opacity.get(),
  }))

  if (target === 0) return null
  return <AnimatedRect x={x} width={width} rx={BAR_RADIUS} fill={fill} animatedProps={animated} />
}

function Key({ colour, label }: { colour: string; label: string }) {
  const { colors } = useTheme()
  return (
    <View style={styles.legendItem}>
      <View style={[styles.swatch, { backgroundColor: colour }]} />
      <Text style={[styles.legendText, { color: colors.textMuted }]}>{label}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },

  plot: { height: CHART_HEIGHT },
  hits: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row' },
  hit: { flex: 1, height: '100%' },
  hitFill: { flex: 1 },

  axis: { flexDirection: 'row' },
  axisLabel: {
    flex: 1,
    textAlign: 'center',
    fontFamily: fontFamily.displayMedium,
    fontSize: fontSize.body,
  },

  legend: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginTop: spacing.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  legendText: { fontSize: fontSize.body },
  hint: { fontSize: fontSize.body, marginLeft: 'auto' },
})
