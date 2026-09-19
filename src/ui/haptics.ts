import * as Haptics from 'expo-haptics'

/**
 * Touch feedback, named by what happened rather than by waveform.
 *
 * Wrapped for two reasons. Call sites should say `selection()` rather than
 * pick an impact style, so the vocabulary stays consistent across screens;
 * and haptics must never be able to break a screen — the hardware is absent
 * on some devices and disabled by user setting on others, so every call is
 * fire-and-forget and swallows its own failure.
 *
 * Used sparingly. A phone that buzzes at every tap is a phone people turn the
 * feature off on, which costs the feedback that was worth having. Reserved
 * for: changing a selection, committing a state change, and failure.
 */

const safely = (run: () => Promise<unknown>) => {
  void run().catch(() => {
    // Not worth a log line. No haptic is a cosmetic loss, and a rejected
    // promise here must not surface anywhere.
  })
}

/** A value changed under the thumb — a segment, a selected bar. */
export function selection(): void {
  safely(() => Haptics.selectionAsync())
}

/** Something was committed and the user should feel it land. */
export function committed(): void {
  safely(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success))
}

/** A destructive or irreversible action fired. */
export function warned(): void {
  safely(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning))
}

/** A swipe crossed the threshold where releasing would act. */
export function threshold(): void {
  safely(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium))
}
