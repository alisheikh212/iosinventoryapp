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
