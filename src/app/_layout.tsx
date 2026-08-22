import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { useDatabaseMigrations } from '@/db/client'
import { colors, fontSize, fontWeight, spacing } from '@/ui/theme'

export default function RootLayout() {
  const { success, error } = useDatabaseMigrations()

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        {error ? (
          <Blocking
            title="The app could not start"
            body={`Your data is still on the device. Please reopen the app.\n\n${error.message}`}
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
