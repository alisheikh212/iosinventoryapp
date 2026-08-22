import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { useDatabaseMigrations } from '@/db/client'
import { logError } from '@/log'
import { ErrorBoundary } from '@/ui/ErrorBoundary'
import { colors, fontSize, fontWeight, spacing } from '@/ui/theme'

export default function RootLayout() {
  const { success, error } = useDatabaseMigrations()

  // A migration failure is the one error that can cost a user their jobs, so it
  // is worth a record even though the sink is only a console today.
  if (error) logError('db', 'migrations failed to apply', error)

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <ErrorBoundary>
          {error ? (
            <Blocking
              title="The app could not start"
              body={
                'Your jobs are still saved on this phone. Close the app completely and ' +
                'open it again. If it still will not start, get in touch before ' +
                'reinstalling — reinstalling erases the jobs on this device.'
              }
            />
          ) : !success ? (
            <Blocking spinner />
          ) : (
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: colors.background },
              headerTintColor: colors.text,
              headerTitleStyle: {
                fontSize: fontSize.bodyLarge,
                fontWeight: fontWeight.semibold,
              },
              headerBackTitle: 'Back',
              headerShadowVisible: false,
              contentStyle: { backgroundColor: colors.background },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="job/[id]" options={{ title: 'Job' }} />
            <Stack.Screen name="invoice/[jobId]" options={{ title: 'Invoice' }} />
            <Stack.Screen name="customer/[id]" options={{ title: 'Customer' }} />
            <Stack.Screen name="vehicle/[id]" options={{ title: 'Vehicle' }} />
            <Stack.Screen
              name="pick/customer"
              options={{ title: 'Choose customer', presentation: 'modal' }}
            />
            <Stack.Screen
              name="pick/vehicle"
              options={{ title: 'Choose vehicle', presentation: 'modal' }}
            />
          </Stack>
          )}
        </ErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}

/**
 * Held until migrations finish — rendering a screen against a half-migrated
 * database is how drafts get lost.
 */
function Blocking({
  title,
  body,
  spinner,
}: {
  title?: string
  body?: string
  spinner?: boolean
}) {
  return (
    <View style={styles.blocking}>
      {spinner ? <ActivityIndicator size="large" color={colors.primary} /> : null}
      {title ? <Text style={styles.title}>{title}</Text> : null}
      {body ? <Text style={styles.body}>{body}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  blocking: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    gap: spacing.lg,
    backgroundColor: colors.background,
  },
  title: {
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
    color: colors.text,
    textAlign: 'center',
  },
  body: {
    fontSize: fontSize.body,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 24,
  },
})
