import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { TAB_BAR_HEIGHT } from './tokens'

/**
 * How much room a scrolling tab screen must leave at its bottom.
 *
 * The tab bar floats over the content rather than sitting beside it, so this
 * is the price of that: the last row of every list would otherwise be
 * unreachable behind the bar. Returning one number from one place is what
 * stops the four screens drifting apart by a few points each.
 */
export function useTabBarInset(): number {
  return TAB_BAR_HEIGHT + useSafeAreaInsets().bottom
}

/**
 * The same inset plus a gap, for a control pinned directly above the bar.
 *
 * Clearing the bar exactly is not enough for a button: a CTA whose edge meets
 * the tab bar reads as clipped even when it is not, so it gets air.
 */
export function useFooterInset(gap = 12): number {
  return useTabBarInset() + gap
}
