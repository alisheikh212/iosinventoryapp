import { useMemo, useState } from 'react'
import { PanResponder, Text, View, type LayoutChangeEvent } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { Button } from '@/ui/Button'
import { useTheme } from '@/ui/ThemeProvider'
import { makeStyles } from '@/ui/makeStyles'
import { fontSize, fontWeight, radius, spacing } from '@/ui/tokens'

/**
 * Sign-off on the bonnet, with a finger.
 *
 * The stroke is captured as SVG path data rather than an image: a path is a few
 * kilobytes, embeds directly into the invoice HTML with no encoding step, and
 * stays crisp when the customer prints it. A rasterised signature would be
 * either fuzzy on paper or heavy in the PDF.
 *
 * Coordinates are recorded in a fixed 600×200 space regardless of how wide the
 * pad is drawn on screen, so the same signature renders identically in the
 * phone preview and on an A4 page.
 */

const VIEW_BOX_WIDTH = 600
const VIEW_BOX_HEIGHT = 200

/**
 * A tap produces a single move command and nothing else. Anything with a second
 * point involved the finger actually travelling, which is the only thing that
 * distinguishes a signature from a stray touch while scrolling. A higher bar
 * was tempting but wrong: it silently rejects a short initial or an "X", and
 * the user gets a greyed-out button with no explanation why.
 */
const MIN_POINTS = 2

type Props = {
  /** Existing signature, if the job has already been signed. */
  value: string | null
  onSave: (svgPath: string) => void
  onClear: () => void
}

export function SignaturePad({ value, onSave, onClear }: Props) {
  const styles = useStyles()
  const { colors } = useTheme()
  /**
   * Every stroke drawn since the pad was last cleared. The one being drawn is
   * simply the last entry, which avoids tracking in-progress state separately —
   * and means no mutable ref has to be read while rendering.
   */
  const [paths, setPaths] = useState<string[]>([])
  const [padSize, setPadSize] = useState({ width: 1, height: 1 })

  const responder = useMemo(() => {
    const point = (x: number, y: number) => {
      // The pad and the view box share an aspect ratio, so a single scale keeps
      // the signature's proportions whatever width the pad is laid out at.
      const scale = Math.min(
        VIEW_BOX_WIDTH / padSize.width,
        VIEW_BOX_HEIGHT / padSize.height,
      )
      return `${(x * scale).toFixed(1)} ${(y * scale).toFixed(1)}`
    }

    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: ({ nativeEvent }) => {
        const start = `M${point(nativeEvent.locationX, nativeEvent.locationY)}`
        setPaths((previous) => [...previous, start])
      },
      onPanResponderMove: ({ nativeEvent }) => {
        const next = ` L${point(nativeEvent.locationX, nativeEvent.locationY)}`
        setPaths((previous) =>
          previous.length === 0
            ? previous
            : [...previous.slice(0, -1), previous[previous.length - 1] + next],
        )
      },
    })
  }, [padSize])

  const onLayout = ({ nativeEvent }: LayoutChangeEvent) => {
    const { width, height } = nativeEvent.layout
    setPadSize({ width: width || 1, height: height || 1 })
  }

  const drawn = paths.length > 0
  // Counted from the path data itself, so the check cannot drift out of step
  // with what is actually on the pad.
  const pointCount = paths.join(' ').split(/[ML]/).length - 1
  const enoughToSave = pointCount >= MIN_POINTS

  const clear = () => {
    setPaths([])
    onClear()
  }

  const save = () => {
    const path = paths.join(' ')
    if (path === '') return
    onSave(path)
    setPaths([])
  }

  // An already-signed job shows the stored signature rather than an empty pad,
  // so the user can see what the customer signed without redrawing it.
  const saved = !drawn ? value : null
  const rendered = saved ? [saved] : paths

  return (
    <View style={styles.container}>
      <View style={styles.pad} onLayout={onLayout} {...responder.panHandlers}>
        <Svg
          width="100%"
          height="100%"
          viewBox={`0 0 ${VIEW_BOX_WIDTH} ${VIEW_BOX_HEIGHT}`}
          pointerEvents="none"
        >
          {rendered.map((stroke, index) => (
            <Path
              key={index}
              d={stroke}
              stroke={colors.text}
              strokeWidth={4}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </Svg>

        {rendered.length === 0 ? (
          <Text style={styles.hint} pointerEvents="none">
            Sign here
          </Text>
        ) : null}
      </View>

      <View style={styles.actions}>
        {drawn ? (
          <>
            <Button
              label="Save signature"
              variant="secondary"
              disabled={!enoughToSave}
              onPress={save}
            />
            {!enoughToSave ? (
              <Text style={styles.tooShort}>
                That was a tap rather than a signature — draw across the box to sign.
              </Text>
            ) : null}
            <Button label="Start again" variant="secondary" onPress={clear} />
          </>
        ) : saved ? (
          <Button label="Sign again" variant="secondary" onPress={clear} />
        ) : null}
      </View>
    </View>
  )
}

const useStyles = makeStyles((colors) => ({
  container: { gap: spacing.md },
  pad: {
    // Matches the view box, so what is drawn is what is stored.
    aspectRatio: VIEW_BOX_WIDTH / VIEW_BOX_HEIGHT,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: {
    position: 'absolute',
    fontSize: fontSize.body,
    fontWeight: fontWeight.medium,
    color: colors.borderStrong,
  },
  actions: { gap: spacing.sm },
  tooShort: { fontSize: fontSize.body, color: colors.textMuted, lineHeight: 22 },
}))
