import { Ionicons } from '@expo/vector-icons'
import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { getBusiness } from '@/db/repositories/businessRepo'
import { recentActivity } from '@/db/repositories/activityRepo'
import { groupActivity, timeAgo, type ActivityGroup, type ActivityKind } from '@/domain/activity'
import { ListGroup, ListRow } from '@/ui/List'
import { useTheme } from '@/ui/ThemeProvider'
import type { Palette } from '@/ui/tokens'
import { fontFamily, fontSize, radius, spacing } from '@/ui/tokens'

/**
 * Notifications, derived from the data rather than pushed to the device.
 *
 * Worth being plain about, because the name sets an expectation this cannot
 * meet: nothing is delivered while the app is closed and nothing is stored.
 * Every row is read out of invoices and customers by their own timestamps,
 * so this is a record of what has happened, available when you look.
 *
 * There is deliberately no unread state. Tracking it needs a store, and a
 * badge that is wrong about what you have already seen is worse than no
 * badge at all. Urgency is carried by the overdue count on the dashboard,
 * which is derived from the same truth and cannot drift from it.
 */

const ICON: Record<ActivityKind, { name: keyof typeof Ionicons.glyphMap; ink: keyof Palette; soft: keyof Palette }> = {
  paid: { name: 'checkmark-circle', ink: 'success', soft: 'successSoft' },
  overdue: { name: 'alert-circle', ink: 'danger', soft: 'dangerSoft' },
  issued: { name: 'document-text', ink: 'info', soft: 'infoSoft' },
  customer: { name: 'person-add', ink: 'accentText', soft: 'accentSoft' },
}

export default function NotificationsScreen() {
  const { colors } = useTheme()
  const router = useRouter()
  const [groups, setGroups] = useState<ActivityGroup[]>([])

  useFocusEffect(
    useCallback(() => {
      const business = getBusiness()
      setGroups(groupActivity(recentActivity(new Date(), business?.currencyCode ?? 'GBP')))
    }, []),
  )

  if (groups.length === 0) {
    return (
      <View style={[styles.empty, { backgroundColor: colors.canvas }]}>
        <Text style={[styles.emptyTitle, { color: colors.text }]}>Nothing yet</Text>
        <Text style={[styles.emptyBody, { color: colors.textMuted }]}>
          Payments, invoices you send and customers you add will show up here as they
          happen.
        </Text>
      </View>
    )
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.canvas }}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {groups.map((group) => (
        <ListGroup key={group.title} title={group.title}>
          {group.events.map((event, index) => {
            const icon = ICON[event.kind]
            return (
              <ListRow
                key={event.id}
                first={index === 0}
                title={event.title}
                subtitle={event.subtitle}
                leading={
                  <View
                    style={[styles.icon, { backgroundColor: colors[icon.soft] as string }]}
                  >
                    <Ionicons
                      name={icon.name}
                      size={18}
                      color={colors[icon.ink] as string}
                    />
                  </View>
                }
                trailing={
                  <Text style={[styles.when, { color: colors.textMuted }]}>
                    {timeAgo(event.at)}
                  </Text>
                }
                accessibilityLabel={`${event.title}. ${event.subtitle ?? ''} ${timeAgo(event.at)}`}
                onPress={
                  event.jobId
                    ? () =>
                        router.push({
                          pathname: '/invoice/[jobId]',
                          params: { jobId: event.jobId as string },
                        })
                    : undefined
                }
              />
            )
          })}
        </ListGroup>
      ))}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingBottom: spacing.huge, gap: spacing.section },
  icon: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  when: { fontSize: fontSize.body },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    gap: spacing.md,
  },
  emptyTitle: { fontFamily: fontFamily.display, fontSize: fontSize.title },
  emptyBody: { fontSize: fontSize.body, lineHeight: 24, textAlign: 'center' },
})
