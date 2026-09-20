import { useState } from 'react'
import { Ionicons } from '@expo/vector-icons'
import { Image, Pressable, Text, View } from 'react-native'
import type { Photo } from '@/db/schema'
import type { PhotoKind } from '@/db/repositories/photoRepo'
import { AddPhotoSheet } from './AddPhotoSheet'
import { Button } from '@/ui/Button'
import { useTheme } from '@/ui/ThemeProvider'
import { makeStyles } from '@/ui/makeStyles'
import { fontSize, fontWeight, MIN_TOUCH_TARGET, radius, spacing } from '@/ui/tokens'

/**
 * Before-and-after photos on the job.
 *
 * For detailing, dent repair and wheel refurbishment the photographs *are* the
 * product, so this sits on the job screen rather than behind a menu. Order is
 * editable because before/after only reads correctly in sequence — an "after"
 * shot above its "before" tells the wrong story.
 *
 * The label is changed by tapping the photo itself rather than a row of small
 * buttons: it gives the control a 96pt target, which is what this audience
 * needs with cold or dirty hands (docs/PRD.md §8).
 */

const KIND_LABEL: Record<PhotoKind, string> = {
  before: 'Before',
  after: 'After',
  other: 'Photo',
}

type Props = {
  photos: Photo[]
  busy?: boolean
  error?: string | null
  onAdd: (source: 'camera' | 'library') => void
  onCycleKind: (photo: Photo) => void
  onMove: (photo: Photo, direction: -1 | 1) => void
  onRemove: (photo: Photo) => void
}

export function PhotoStrip({
  photos,
  busy = false,
  error,
  onAdd,
  onCycleKind,
  onMove,
  onRemove,
}: Props) {
  const [sheetOpen, setSheetOpen] = useState(false)
  const styles = useStyles()
  return (
    <View style={styles.container}>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {photos.map((photo, index) => (
        <View key={photo.id} style={styles.row}>
          <Pressable
            onPress={() => onCycleKind(photo)}
            accessibilityRole="button"
            accessibilityLabel={`${KIND_LABEL[photo.kind as PhotoKind]} photo. Tap to change the label.`}
            style={({ pressed }) => [styles.thumbWrap, pressed && styles.pressed]}
          >
            <Image source={{ uri: photo.uri }} style={styles.thumb} resizeMode="cover" />
            <View style={styles.kindChip}>
              <Text style={styles.kindText}>{KIND_LABEL[photo.kind as PhotoKind]}</Text>
            </View>
          </Pressable>

          <View style={styles.controls}>
            <IconButton
              name="arrow-up"
              label="Move up"
              disabled={index === 0}
              onPress={() => onMove(photo, -1)}
            />
            <IconButton
              name="arrow-down"
              label="Move down"
              disabled={index === photos.length - 1}
              onPress={() => onMove(photo, 1)}
            />
            <IconButton name="trash-outline" label="Remove photo" onPress={() => onRemove(photo)} />
          </View>
        </View>
      ))}

      <Button
        label={photos.length === 0 ? 'Add photos' : 'Add another'}
        variant="secondary"
        loading={busy}
        onPress={() => setSheetOpen(true)}
      />

      <AddPhotoSheet
        visible={sheetOpen}
        onPick={onAdd}
        onClose={() => setSheetOpen(false)}
      />

      <Text style={styles.hint}>
        {photos.length === 0
          ? 'Optional. Photos stay on the job unless you turn them on for invoices in Settings.'
          : 'Tap a photo to switch between Before, After and Photo.'}
      </Text>
    </View>
  )
}

function IconButton({
  name,
  label,
  onPress,
  disabled = false,
}: {
  name: keyof typeof Ionicons.glyphMap
  label: string
  onPress: () => void
  disabled?: boolean
}) {
  const styles = useStyles()
  const { colors } = useTheme()
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.iconButton,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Ionicons name={name} size={22} color={disabled ? colors.border : colors.text} />
    </Pressable>
  )
}

const useStyles = makeStyles((colors) => ({
  container: { gap: spacing.md },
  error: { fontSize: fontSize.body, color: colors.danger, lineHeight: 22 },

  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  thumbWrap: {
    width: 96,
    height: 96,
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  thumb: { width: '100%', height: '100%' },
  kindChip: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(17, 24, 39, 0.82)',
    paddingVertical: 3,
    alignItems: 'center',
  },
  kindText: {
    fontSize: fontSize.body - 3,
    fontWeight: fontWeight.bold,
    letterSpacing: 0.6,
    color: colors.textInverse,
  },

  controls: { flexDirection: 'row', gap: spacing.sm },
  iconButton: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6 },
  disabled: { opacity: 0.4 },

  actions: { gap: spacing.sm },
  hint: { fontSize: fontSize.body, color: colors.textMuted, lineHeight: 22 },
}))
