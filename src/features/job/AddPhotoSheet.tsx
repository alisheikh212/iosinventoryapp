import { Ionicons } from '@expo/vector-icons'
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { useTheme } from '@/ui/ThemeProvider'
import { PressableScale } from '@/ui/motion'
import { fontFamily, fontSize, radius, spacing } from '@/ui/tokens'

/**
 * Where a photo comes from, asked once.
 *
 * Replaces two side-by-side buttons that sat on the job screen whether or not
 * anyone wanted a photo. Moving the choice into a sheet gives the job form
 * back the room and makes adding a photo one deliberate act rather than two
 * competing ones.
 *
 * **There is no "scan document" tile**, though the reference has one. Real
 * scanning means edge detection and perspective correction; the camera alone
 * gives neither, and a tile labelled Scan that simply takes a photo would
 * promise something the app cannot do. It can be added properly when there is
 * a scanner module behind it.
 */

type Source = 'camera' | 'library'

export function AddPhotoSheet({
  visible,
  onPick,
  onClose,
}: {
  visible: boolean
  onPick: (source: Source) => void
  onClose: () => void
}) {
  const { colors, elevation } = useTheme()

  const choose = (source: Source) => {
    onClose()
    onPick(source)
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      {/* Tapping away closes it. Nothing is committed by opening this, so
          dismissal costs nothing and blocking it would only be obstructive. */}
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close">
        <Pressable
          style={[styles.sheet, { backgroundColor: colors.surface }, elevation(3)]}
          onPress={(event) => event.stopPropagation()}
        >
          <View style={[styles.grabber, { backgroundColor: colors.borderStrong }]} />
          <Text style={[styles.title, { color: colors.text }]}>Add to job</Text>

          <View style={styles.tiles}>
            <Tile
              icon="images-outline"
              label="Photo library"
              onPress={() => choose('library')}
            />
            <Tile icon="camera-outline" label="Take photo" onPress={() => choose('camera')} />
          </View>

          <PressableScale
            accessibilityRole="button"
            onPress={onClose}
            style={styles.cancel}
            scaleTo={0.98}
          >
            <Text style={[styles.cancelText, { color: colors.textMuted }]}>Cancel</Text>
          </PressableScale>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

function Tile({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap
  label: string
  onPress: () => void
}) {
  const { colors } = useTheme()

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      scaleTo={0.96}
      style={[styles.tile, { backgroundColor: colors.fill }]}
    >
      <Ionicons name={icon} size={26} color={colors.accentText} />
      <Text style={[styles.tileLabel, { color: colors.text }]}>{label}</Text>
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(6, 6, 8, 0.6)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.xl,
    paddingBottom: spacing.huge,
    gap: spacing.lg,
  },
  grabber: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center' },
  title: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.title,
    letterSpacing: -0.4,
  },
  tiles: { flexDirection: 'row', gap: spacing.md },
  tile: {
    flex: 1,
    minHeight: 104,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  tileLabel: { fontFamily: fontFamily.displaySemi, fontSize: fontSize.body },
  cancel: { minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  cancelText: { fontFamily: fontFamily.displaySemi, fontSize: fontSize.bodyLarge },
})
