import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { useDatabaseMigrations } from '@/db/client'
import { logError } from '@/log'
import { AnimatedSplash } from '@/ui/AnimatedSplash'
import { ErrorBoundary } from '@/ui/ErrorBoundary'
import { ThemeProvider, useTheme } from '@/ui/ThemeProvider'
import { fontFamily, fontSize, spacing } from '@/ui/tokens'

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/*
        The boundary is outermost so that a failure in the theme provider or the
        safe-area provider still lands on a readable screen rather than a white
        one. It reads the palette from Appearance for the same reason.
      */}
      <ErrorBoundary>
        <ThemeProvider>
          <SafeAreaProvider>
            <AppShell />
          </SafeAreaProvider>
        </ThemeProvider>
      </ErrorBoundary>
    </GestureHandlerRootView>
  )
}

/**
 * Sits inside the provider so it can read the active palette, and holds the app
 * back until both the database and the typeface are ready.
 *
 * Waiting on the font matters more than it sounds. Without it the first frame
 * renders every heading in the system font and reflows when Cabinet arrives,
 * which is one of the most obvious "cheap app" tells there is.
 */
function AppShell() {
  const { colors, isDark } = useTheme()
  const { success, error } = useDatabaseMigrations()
  // Bundled rather than fetched: these ship inside the app, so there is no
  // network on the launch path and no first-run flash of the system font.
  const [fontsReady] = useFonts({
    'Cabinet-Medium': require('../../assets/fonts/CabinetGrotesk-Medium.ttf'),
    'Cabinet-Bold': require('../../assets/fonts/CabinetGrotesk-Bold.ttf'),
    'Cabinet-Extrabold': require('../../assets/fonts/CabinetGrotesk-Extrabold.ttf'),
    'Cabinet-Black': require('../../assets/fonts/CabinetGrotesk-Black.ttf'),
  })

  // A migration failure is the one error that can cost a user their jobs, so it
  // is worth a record even though the sink is only a console today.
  if (error) logError('db', 'migrations failed to apply', error)

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {error ? (
        <Blocking
          title="The app could not start"
          body={
            'Your jobs are still saved on this phone. Close the app completely and open ' +
            'it again. If it still will not start, get in touch before reinstalling — ' +
            'reinstalling erases the jobs on this device.'
          }
        />
      ) : !success || !fontsReady ? (
        <AnimatedSplash fontReady={fontsReady} />
      ) : (
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.canvas },
            headerTintColor: colors.text,
            headerTitleStyle: {
              fontFamily: fontFamily.displayBold,
              fontSize: fontSize.bodyLarge,
            },
            headerBackTitle: 'Back',
            headerShadowVisible: false,
            contentStyle: { backgroundColor: colors.canvas },
            // A horizontal push reads as "further in", which is what every one
            // of these routes is.
            animation: 'slide_from_right',
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="job/[id]" options={{ title: 'Job' }} />
          <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
          <Stack.Screen name="settings/business" options={{ title: 'Business details' }} />
          <Stack.Screen name="settings/invoice" options={{ title: 'Invoice design' }} />
          <Stack.Screen name="settings/payments" options={{ title: 'Payment settings' }} />
          <Stack.Screen name="settings/appearance" options={{ title: 'Appearance' }} />
          <Stack.Screen name="settings/data" options={{ title: 'Your data' }} />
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
    </>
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
  const { colors } = useTheme()

  return (
    <View style={[styles.blocking, { backgroundColor: colors.canvas }]}>
      {spinner ? <ActivityIndicator size="large" color={colors.accent} /> : null}
      {title ? <Text style={[styles.title, { color: colors.text }]}>{title}</Text> : null}
      {body ? <Text style={[styles.body, { color: colors.textMuted }]}>{body}</Text> : null}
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
  },
  title: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.title,
    textAlign: 'center',
  },
  body: { fontSize: fontSize.body, textAlign: 'center', lineHeight: 24 },
})
