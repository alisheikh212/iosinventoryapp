import { Ionicons } from '@expo/vector-icons'
import { BlurView } from 'expo-blur'
import { Tabs } from 'expo-router'
import { StyleSheet } from 'react-native'
import { useTheme } from '@/ui/ThemeProvider'
import * as haptics from '@/ui/haptics'
import { fontFamily, fontSize } from '@/ui/tokens'

/**
 * Four tabs. Vehicles live inside customers rather than becoming a separate
 * database interface (docs/PRD.md §7); Earnings was added once there was real
 * invoice history worth looking at.
 *
 * The icons switch between outline and filled with the active state rather
 * than relying on tint alone, so the current tab is legible in bright sun and
 * to anyone who does not separate the two colours easily.
 *
 * The bar itself is a translucent material over a hairline rather than a solid
 * slab. Content scrolling beneath it stays faintly visible, which is what
 * tells you the list continues past the bar instead of ending at it — and it
 * is the single detail that most separates a native-feeling tab bar from a
 * view with buttons pinned to the bottom.
 */
export default function TabsLayout() {
  const { colors, isDark } = useTheme()

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.canvas },
        headerTintColor: colors.text,
        headerTitleStyle: {
          fontFamily: fontFamily.displayBold,
          fontSize: fontSize.bodyLarge,
        },
        headerShadowVisible: false,
        tabBarActiveTintColor: colors.accentText,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: {
          fontFamily: fontFamily.displaySemi,
          fontSize: fontSize.micro,
          letterSpacing: 0.1,
        },
        tabBarBackground: () => (
          <BlurView
            tint={isDark ? 'systemThickMaterialDark' : 'systemThickMaterialLight'}
            intensity={80}
            style={StyleSheet.absoluteFill}
          />
        ),
        tabBarStyle: {
          position: 'absolute',
          backgroundColor: 'transparent',
          borderTopColor: colors.separator,
          borderTopWidth: StyleSheet.hairlineWidth,
          // Let the system own the height so the bar sits correctly on every
          // device and with the home indicator; pinning it to 88 was why it
          // felt slightly wrong on newer phones.
          paddingTop: 6,
        },
        tabBarItemStyle: { paddingTop: 2 },
        sceneStyle: { backgroundColor: colors.canvas },
      }}
      screenListeners={{ tabPress: () => haptics.selection() }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Jobs',
          headerShown: false,
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? 'construct' : 'construct-outline'}
              size={size}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="earnings"
        options={{
          title: 'Earnings',
          headerShown: false,
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? 'stats-chart' : 'stats-chart-outline'}
              size={size}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="customers"
        options={{
          title: 'Customers',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'people' : 'people-outline'} size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? 'settings' : 'settings-outline'}
              size={size}
              color={color}
            />
          ),
        }}
      />
    </Tabs>
  )
}
