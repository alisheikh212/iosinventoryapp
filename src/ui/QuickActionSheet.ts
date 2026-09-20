import { ActionSheetIOS, Platform } from 'react-native'
import * as haptics from './haptics'

/**
 * Contextual actions, on the system sheet.
 *
 * A module rather than a component, because `ActionSheetIOS` is imperative:
 * wrapping it in JSX would mean holding open/closed state on every screen
 * that uses it, for a thing the platform already manages.
 *
 * The system sheet, not a hand-rolled one. It inherits the blur, the dismiss
 * gesture, Dynamic Type, the destructive styling and VoiceOver's ordering —
 * four things a bespoke sheet gets subtly wrong, each of which is what makes
 * the difference between feeling native and looking native.
 *
 * Actions that do not apply are simply not passed. An action sheet of mostly
 * disabled rows teaches people that the menu is not worth opening.
 */

export type QuickAction = {
  label: string
  onAct: () => void
  destructive?: boolean
}

export function showQuickActions({
  title,
  message,
  actions,
}: {
  title?: string
  message?: string
  actions: QuickAction[]
}): void {
  // Android and web get nothing rather than a half-native imitation. The app
  // ships iOS only; this is a guard, not a fallback.
  if (Platform.OS !== 'ios' || actions.length === 0) return

  const destructiveIndex = actions.findIndex((action) => action.destructive)

  ActionSheetIOS.showActionSheetWithOptions(
    {
      title,
      message,
      options: ['Cancel', ...actions.map((action) => action.label)],
      cancelButtonIndex: 0,
      destructiveButtonIndex: destructiveIndex === -1 ? undefined : destructiveIndex + 1,
    },
    (index: number) => {
      if (index === 0) return
      const action = actions[index - 1]
      if (!action) return

      // Destructive actions get the warning pattern, everything else the
      // lighter selection tick — the hand should be able to tell them apart.
      if (action.destructive) haptics.warned()
      else haptics.selection()
      action.onAct()
    },
  )
}
