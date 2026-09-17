import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Svg, { Line, Rect } from 'react-native-svg'
import { spanLabel, type Granularity, type RevenueBucket } from '@/domain/earnings'
import { formatMoney } from '@/domain/money'
import { useTheme } from '@/ui/ThemeProvider'
import { PressableScale } from '@/ui/motion'
import { fontFamily, fontSize, radius, spacing, tabularNumbers } from '@/ui/tokens'

/**
 * Invoiced vs paid, by period.
 *
 * **Form.** Paid money is a *subset* of invoiced money, not a separate series,
 * so this is part-to-whole rather than two bars side by side. Each bar is what
 * was billed; the solid portion is what has actually landed. Grouped bars would
 * imply the two are independent and invite reading the total as the sum of
 * both, which would double-count every paid invoice.
 *
 * **Colour.** The two regions are told apart by *fill density* — solid against a
 * flat tint — not by hue. That is deliberate: green-against-orange measures a
 * ΔE of about 6–7 for deuteranopia, which is the unsafe band, and this audience
 * is overwhelmingly men, roughly one in twelve of whom has a red-green
 * deficiency. Colour here reinforces an encoding that already works in
 * greyscale rather than carrying it.
 *
 * **Interaction.** Tapping a bar names the period and its figures, which is the
 * mobile equivalent of a hover tooltip. Without it the only readable values
 * would be the axis labels.
 */

const CHART_HEIGHT = 168
const BAR_RADIUS = 4
/** Keeps a zero month visible as a baseline nub rather than nothing at all. */
const MIN_BAR_HEIGHT = 3

type Props = {
  buckets: RevenueBucket[]
  currencyCode: string
  granularity: Granularity
  /** The period the rest of the screen is scoped to, or null for all of it. */
  selected: number | null
  onSelect: (index: number | null) => void
}

export function RevenueChart({
  buckets,
  currencyCode,
  granularity,
  selected,
  onSelect,
}: Props) {
  const { colors } = useTheme()
  const [width, setWidth] = useState(0)
  const periodNoun = granularity === 'week' ? 'week' : 'month'

  const peak = Math.max(...buckets.map((bucket) => bucket.invoicedMinor), 1)
  const active = selected !== null ? buckets[selected] : null

  // Bars share the width evenly; the gap is a proportion so the chart holds up
  // from six months on a small phone to twelve on a large one.
  const slot = buckets.length > 0 ? width / buckets.length : 0
  const barWidth = Math.max(8, slot * 0.54)

  const money = (minor: number) => formatMoney(minor, currencyCode)

  return (
    <View style={styles.container}>
      <View style={styles.readout}>
        {active ? (
          <>
            <Text style={[styles.readoutLabel, { color: colors.textMuted }]}>
              {active.label}
            </Text>
            <Text style={[styles.readoutValue, { color: colors.text }]}>
              {money(active.invoicedMinor)}
            </Text>
            <Text style={[styles.readoutSub, { color: colors.textMuted }]}>
              {money(active.paidMinor)} paid
              {active.invoicedMinor > active.paidMinor
                ? ` · ${money(active.invoicedMinor - active.paidMinor)} still owed`
                : ''}
            </Text>
          </>
        ) : (
          <>
            <Text style={[styles.readoutLabel, { color: colors.textMuted }]}>Billed</Text>
            <Text style={[styles.readoutValue, { color: colors.text }]}>
              {money(buckets.reduce((sum, bucket) => sum + bucket.invoicedMinor, 0))}
            </Text>
            <Text style={[styles.readoutSub, { color: colors.textMuted }]}>
              {spanLabel(buckets)} · tap a bar for one {periodNoun}
            </Text>
          </>
        )}
      </View>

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
            {buckets.map((bucket, index) => {
              const centre = slot * index + slot / 2
              const x = centre - barWidth / 2

              const invoicedHeight =
                bucket.invoicedMinor > 0
                  ? Math.max(MIN_BAR_HEIGHT, (bucket.invoicedMinor / peak) * (CHART_HEIGHT - 8))
                  : 0
              const isSelected = selected === index

              return (
                <Rect
                  key={bucket.start.toISOString()}
                  x={x}
                  y={CHART_HEIGHT - invoicedHeight}
                  width={barWidth}
                  height={invoicedHeight}
                  rx={BAR_RADIUS}
                  fill={colors.chartTrack}
                  opacity={selected === null || isSelected ? 1 : 0.45}
                />
              )
            })}
            {buckets.map((bucket, index) => {
              const centre = slot * index + slot / 2
              const x = centre - barWidth / 2
              const paidHeight =
                bucket.paidMinor > 0
                  ? Math.max(MIN_BAR_HEIGHT, (bucket.paidMinor / peak) * (CHART_HEIGHT - 8))
                  : 0
              if (paidHeight === 0) return null

              return (
                <Rect
                  key={`${bucket.start.toISOString()}-paid`}
                  x={x}
                  y={CHART_HEIGHT - paidHeight}
                  width={barWidth}
                  height={paidHeight}
                  rx={BAR_RADIUS}
                  fill={colors.success}
                  opacity={selected === null || selected === index ? 1 : 0.45}
                />
              )
            })}
          </Svg>
        ) : null}

        {/* Hit targets sit above the drawing and are wider than the bars, because
            a 12pt bar is not a 44pt touch target. */}
        <View style={styles.hits} pointerEvents="box-none">
          {buckets.map((bucket, index) => (
            <PressableScale
              key={`${bucket.start.toISOString()}-hit`}
              accessibilityRole="button"
              accessibilityLabel={`${bucket.label}: ${money(bucket.invoicedMinor)} billed, ${money(
                bucket.paidMinor,
              )} paid`}
              onPress={() => onSelect(selected === index ? null : index)}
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
              { color: selected === index ? colors.text : colors.textMuted },
            ]}
          >
            {bucket.axisLabel}
          </Text>
        ))}
      </View>

      {/* Two series, so a legend is always present — identity is never left to
          colour alone. */}
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: colors.success }]} />
          <Text style={[styles.legendText, { color: colors.textMuted }]}>Paid</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: colors.chartTrack }]} />
          <Text style={[styles.legendText, { color: colors.textMuted }]}>Still owed</Text>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { gap: spacing.lg },

  readout: { gap: 2 },
  readoutLabel: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  readoutValue: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.heading,
    letterSpacing: -0.8,
    ...tabularNumbers,
  },
  readoutSub: { fontSize: fontSize.body, ...tabularNumbers },

  plot: { height: CHART_HEIGHT },
  hits: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
  },
  hit: { flex: 1, height: '100%' },
  hitFill: { flex: 1 },

  axis: { flexDirection: 'row', marginTop: spacing.sm },
  axisLabel: {
    flex: 1,
    textAlign: 'center',
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
  },

  legend: { flexDirection: 'row', gap: spacing.lg },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  swatch: { width: 14, height: 14, borderRadius: radius.sm / 2 },
  legendText: { fontSize: fontSize.body },
})
