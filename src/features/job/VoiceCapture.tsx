import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import { getDeviceId } from '@/db/repositories/settingRepo'
import { listCustomers } from '@/db/repositories/customerRepo'
import { listVehiclesForCustomer, describeVehicle } from '@/db/repositories/vehicleRepo'
import type { JobActions } from '@/features/job/useJob'
import { messageForFailure, VoiceError } from '@/voice/client'
import { extract } from '@/voice/extract'
import { useVoiceCapture } from '@/voice/useVoiceCapture'
import type { DecimalSeparator } from '@/domain/money'
import { ConfirmLabour } from './ConfirmLabour'
import { useTheme } from '@/ui/ThemeProvider'
import { useReducedMotion } from '@/ui/motion'
import { fontFamily, fontSize, PRIMARY_CTA_HEIGHT, radius, spacing, spring } from '@/ui/tokens'

/**
 * Hold to talk. The reason this app exists in a form a mechanic will actually
 * use: it removes typing on a phone with dirty hands.
 *
 * The button never reports a network error — a failed extraction still leaves
 * the transcript on screen and every field typeable, so nothing is lost
 * (docs/PRD.md §6).
 */
export function VoiceCapture({
  actions,
  regionCode,
  currencyCode,
  decimalSeparator,
  transcript,
}: {
  actions: JobActions
  regionCode: string
  currencyCode: string
  decimalSeparator: DecimalSeparator
  transcript: string | null
}) {
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  // Labour figures wait here until the user has looked at them. Everything
  // else from the extraction is applied immediately — a wrong customer name is
  // visible on screen and costs nothing to fix, whereas a wrong rate becomes
  // money and is the one thing worth interrupting someone for.
  const [pendingLabour, setPendingLabour] = useState<{
    hours: number | null
    rate: number | null
  } | null>(null)

  const handleTranscript = async (text: string) => {
    setNotice(null)
    actions.setTranscript(text)
    setBusy(true)
    try {
      const outcome = await extract({
        transcript: text,
        deviceId: getDeviceId(),
        regionCode,
        knownCustomers: vocabularyCustomers(),
        knownVehicles: vocabularyVehicles(),
      })
      actions.applyVoiceExtraction(outcome.result)

      const { labourHours, labourRate } = outcome.result
      if (labourHours !== null || labourRate !== null) {
        setPendingLabour({ hours: labourHours, rate: labourRate })
      }
    } catch (error) {
      // Only failures the user can act on reach here; everything else has
      // already degraded to local parsing inside extract().
      setNotice(
        error instanceof VoiceError ? messageForFailure(error.failure) : null,
      )
    } finally {
      setBusy(false)
    }
  }

  const { state, partial, start, stop } = useVoiceCapture(handleTranscript)
  const { colors } = useTheme()
  const reduced = useReducedMotion()
  const listening = state === 'listening'

  // The button breathes while it is listening. On a phone held at arm's length
  // in a noisy yard this is often the only way to tell it is still recording.
  const pulse = useSharedValue(0)
  useEffect(() => {
    if (listening && !reduced) {
      pulse.set(
        withRepeat(
          withSequence(
            withTiming(1, { duration: 620, easing: Easing.inOut(Easing.quad) }),
            withTiming(0, { duration: 620, easing: Easing.inOut(Easing.quad) }),
          ),
          -1,
          false,
        ),
      )
    } else {
      cancelAnimation(pulse)
      pulse.set(withSpring(0, spring.gentle))
    }
  }, [listening, reduced, pulse])

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + pulse.get() * 0.03 }],
    opacity: 1 - pulse.get() * 0.12,
  }))

  return (
    <View style={styles.container}>
      <AnimatedPressable
        onPressIn={start}
        onPressOut={stop}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel="Hold to describe the job out loud"
        accessibilityHint="Hold this button and say the customer, the vehicle and the work you did"
        style={[
          styles.button,
          { backgroundColor: listening ? colors.accentPressed : colors.accent },
          busy && styles.buttonBusy,
          pulseStyle,
        ]}
      >
        {busy ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.buttonLabel}>
            {listening ? 'Listening — release when done' : '🎤   Hold and say the job'}
          </Text>
        )}
      </AnimatedPressable>

      {partial !== '' ? (
        <Text style={[styles.partial, { color: colors.textMuted }]}>{partial}</Text>
      ) : null}

      {state === 'denied' ? (
        <Text style={[styles.notice, { color: colors.textMuted }]}>
          Voice needs microphone and speech permission. You can turn those on in Settings, or
          just type the job in.
        </Text>
      ) : null}

      {notice ? (
        <Text style={[styles.notice, { color: colors.textMuted }]}>{notice}</Text>
      ) : null}

      {transcript ? (
        <View style={[styles.transcriptBlock, { backgroundColor: colors.voiceTint }]}>
          <Text style={[styles.transcriptLabel, { color: colors.accentText }]}>Heard</Text>
          <Text style={[styles.transcript, { color: colors.text }]}>{transcript}</Text>
        </View>
      ) : null}

      {pendingLabour ? (
        <ConfirmLabour
          key={`${pendingLabour.hours}-${pendingLabour.rate}`}
          heardHours={pendingLabour.hours}
          heardRate={pendingLabour.rate}
          currencyCode={currencyCode}
          decimalSeparator={decimalSeparator}
          onConfirm={({ hoursCenti, rateMinor }) => {
            // Only what parsed. A blank or unreadable field leaves the existing
            // value alone rather than writing a zero over it.
            if (hoursCenti !== null) actions.setLabourHours(hoursCenti)
            if (rateMinor !== null) actions.setLabourRate(rateMinor)
            setPendingLabour(null)
          }}
          onSkip={() => setPendingLabour(null)}
        />
      ) : null}
    </View>
  )
}

/** Vocabulary hints — what makes "John Smith" resolve to the saved John Smith. */
function vocabularyCustomers(): string[] {
  return listCustomers()
    .slice(0, 100)
    .map((customer) => customer.name)
}

function vocabularyVehicles(): string[] {
  return listCustomers()
    .slice(0, 50)
    .flatMap((customer) =>
      listVehiclesForCustomer(customer.id).map(
        (vehicle) => describeVehicle(vehicle) || vehicle.plate || '',
      ),
    )
    .filter((value) => value !== '')
    .slice(0, 100)
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  button: {
    minHeight: PRIMARY_CTA_HEIGHT,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  buttonBusy: { opacity: 0.8 },
  buttonLabel: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.bodyLarge,
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  partial: { fontSize: fontSize.body, fontStyle: 'italic' },
  notice: { fontSize: fontSize.body, lineHeight: 22 },
  transcriptBlock: { padding: spacing.lg, borderRadius: radius.md, gap: 2 },
  transcriptLabel: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
  },
  transcript: { fontSize: fontSize.body, lineHeight: 22 },
})

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)
