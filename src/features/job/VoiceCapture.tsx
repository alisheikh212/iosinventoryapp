import { useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { getDeviceId } from '@/db/repositories/settingRepo'
import { listCustomers } from '@/db/repositories/customerRepo'
import { listVehiclesForCustomer, describeVehicle } from '@/db/repositories/vehicleRepo'
import type { JobActions } from '@/features/job/useJob'
import { messageForFailure, VoiceError } from '@/voice/client'
import { extract } from '@/voice/extract'
import { useVoiceCapture } from '@/voice/useVoiceCapture'
import { colors, fontSize, fontWeight, radius, spacing } from '@/ui/theme'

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
  transcript,
}: {
  actions: JobActions
  regionCode: string
  transcript: string | null
}) {
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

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
  const listening = state === 'listening'

  return (
    <View style={styles.container}>
      <Pressable
        onPressIn={start}
        onPressOut={stop}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel="Hold to describe the job out loud"
        accessibilityHint="Hold this button and say the customer, the vehicle and the work you did"
        style={({ pressed }) => [
          styles.button,
          (listening || pressed) && styles.buttonActive,
          busy && styles.buttonBusy,
        ]}
      >
        {busy ? (
          <ActivityIndicator color={colors.textInverse} />
        ) : (
          <Text style={styles.buttonLabel}>
            {listening ? 'LISTENING — RELEASE WHEN DONE' : '🎤  HOLD AND SAY THE JOB'}
          </Text>
        )}
      </Pressable>

      {partial !== '' ? <Text style={styles.partial}>{partial}</Text> : null}

      {state === 'denied' ? (
        <Text style={styles.notice}>
          Voice needs microphone and speech permission. You can turn those on in Settings, or
          just type the job in.
        </Text>
      ) : null}

      {notice ? <Text style={styles.notice}>{notice}</Text> : null}

      {transcript ? (
        <View style={styles.transcriptBlock}>
          <Text style={styles.transcriptLabel}>Heard</Text>
          <Text style={styles.transcript}>{transcript}</Text>
        </View>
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
  container: { paddingHorizontal: spacing.xl, paddingTop: spacing.lg, gap: spacing.sm },
  button: {
    minHeight: 64,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.accent,
  },
  buttonActive: { backgroundColor: colors.accentPressed },
  buttonBusy: { opacity: 0.8 },
  buttonLabel: {
    fontSize: fontSize.bodyLarge,
    fontWeight: fontWeight.bold,
    color: colors.textInverse,
    textAlign: 'center',
  },
  partial: { fontSize: fontSize.body, color: colors.textMuted, fontStyle: 'italic' },
  notice: { fontSize: fontSize.body, color: colors.textMuted, lineHeight: 22 },
  transcriptBlock: {
    padding: spacing.md,
    backgroundColor: colors.voiceTint,
    borderRadius: radius.sm,
    gap: 2,
  },
  transcriptLabel: {
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
    color: colors.accent,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  transcript: { fontSize: fontSize.body, color: colors.text, lineHeight: 22 },
})
