import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'
import { UserFacingError } from '@/errors'

/**
 * Business logo: pick, downscale, embed.
 *
 * The logo is stored as a `data:` URI rather than a file path because the
 * invoice renderer has no network or filesystem access — a path would render
 * as a broken image on a document that has already been sent (src/invoice/html.ts).
 * It also means the logo travels with the invoice snapshot instead of pointing
 * at a file the user might later delete.
 */

/**
 * 600px is about 50mm at print resolution — larger than any template displays
 * it, with headroom for a retina preview and none wasted.
 */
const MAX_EDGE_PX = 600

/**
 * Roughly 400KB of base64. A logo bigger than this is a photograph the user has
 * mistaken for a logo, and every invoice they send would carry the weight.
 */
const MAX_DATA_URI_LENGTH = 400_000

export class LogoError extends UserFacingError {}

export type LogoPickResult =
  /** The user backed out of the picker. Not an error — say nothing. */
  | { status: 'cancelled' }
  | { status: 'picked'; dataUri: string }

/**
 * Opens the photo library and returns a downscaled PNG data URI.
 *
 * PNG rather than JPEG: logos have flat colour and hard edges, which JPEG
 * smears, and a logo with a grey box behind it on every invoice looks worse
 * than no logo at all.
 */
export async function pickLogo(): Promise<LogoPickResult> {
  let picked: ImagePicker.ImagePickerResult
  try {
    picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 1,
    })
  } catch {
    throw new LogoError(
      'Your photo library could not be opened. You can add a logo later in Settings.',
    )
  }

  if (picked.canceled || picked.assets.length === 0) return { status: 'cancelled' }

  const asset = picked.assets[0]

  try {
    const context = ImageManipulator.manipulate(asset.uri)
    // Only shrink, and constrain the long edge only so a wide logo is not
    // squashed into a square. Enlarging a small logo would blur it and grow the
    // data URI that rides on every invoice.
    if (Math.max(asset.width, asset.height) > MAX_EDGE_PX) {
      context.resize(
        asset.width >= asset.height ? { width: MAX_EDGE_PX } : { height: MAX_EDGE_PX },
      )
    }

    const image = await context.renderAsync()
    const saved = await image.saveAsync({ format: SaveFormat.PNG, base64: true })

    if (!saved.base64) {
      throw new LogoError('That image could not be prepared. Try a different one.')
    }

    const dataUri = `data:image/png;base64,${saved.base64}`
    if (dataUri.length > MAX_DATA_URI_LENGTH) {
      throw new LogoError(
        'That image is too detailed to use as a logo. A simple logo or a photo of your ' +
          'business name works best.',
      )
    }

    return { status: 'picked', dataUri }
  } catch (error) {
    if (error instanceof LogoError) throw error
    throw new LogoError('That image could not be prepared. Try a different one.')
  }
}
