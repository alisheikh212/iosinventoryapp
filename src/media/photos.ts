import { Directory, File, Paths } from 'expo-file-system'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'
import { UserFacingError } from '@/errors'

/**
 * Job photos: capture or pick, downscale, store as a file.
 *
 * A phone camera produces 3–5MB per shot. Six of those on a job would make an
 * invoice nobody can send over WhatsApp, and would fill the phone of someone
 * who does five jobs a day. Everything here exists to get that down to
 * something that still shows a scratch on a bumper but costs about 200KB.
 */

/** Long edge in pixels — enough to show damage on a panel at print size. */
const MAX_EDGE_PX = 1600

/** The point where JPEG compression stops being visible on vehicle paint and
 *  starts saving real bytes. */
const QUALITY = 0.7

/** Refuse to write when the phone is nearly full. A half-written photo is worse
 *  than no photo, and the job itself must never be put at risk by one. */
const REQUIRED_FREE_BYTES = 20 * 1024 * 1024

export class PhotoError extends UserFacingError {}

export type PhotoSource = 'camera' | 'library'

export type PhotoResult = { status: 'cancelled' } | { status: 'saved'; uri: string }

function assertSpaceAvailable(): void {
  let available: number
  try {
    available = Paths.availableDiskSpace
  } catch {
    // If the check itself is unavailable, continue: a failed write is handled
    // below, and that is better than blocking a user who had room all along.
    return
  }
  if (available < REQUIRED_FREE_BYTES) {
    throw new PhotoError(
      'Your phone is nearly out of storage, so the photo could not be saved. ' +
        'Free up some space and try again — the job is safe.',
    )
  }
}

function photoDirectory(): Directory {
  const directory = new Directory(Paths.document, 'photos')
  directory.create({ intermediates: true, idempotent: true })
  return directory
}

/**
 * Opens the camera or the library, downscales the result, and stores it in the
 * app's own directory.
 *
 * The picker's file lives in a cache the OS is free to purge, so the image is
 * copied somewhere durable — a photo that vanished before the invoice was sent
 * would be indistinguishable from the app losing the user's work.
 */
export async function capturePhoto(source: PhotoSource): Promise<PhotoResult> {
  assertSpaceAvailable()

  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync()
    if (!permission.granted) {
      throw new PhotoError(
        'The camera is not available. You can allow it in Settings, or add a photo from ' +
          'your library instead.',
      )
    }
  }

  let picked: ImagePicker.ImagePickerResult
  try {
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 }
    picked =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options)
  } catch {
    throw new PhotoError('The photo could not be opened. Try again.')
  }

  if (picked.canceled || picked.assets.length === 0) return { status: 'cancelled' }
  const asset = picked.assets[0]

  try {
    const context = ImageManipulator.manipulate(asset.uri)
    // Only shrink. Resizing to a fixed long edge would *enlarge* anything
    // already smaller, which adds no detail and costs bytes — a 1400px photo
    // came back bigger than the original before this check existed. The aspect
    // ratio is preserved by constraining one edge and letting the other follow.
    const longEdge = Math.max(asset.width, asset.height)
    if (longEdge > MAX_EDGE_PX) {
      context.resize(
        asset.width >= asset.height ? { width: MAX_EDGE_PX } : { height: MAX_EDGE_PX },
      )
    }

    const rendered = await context.renderAsync()
    const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: QUALITY })

    const destination = new File(photoDirectory(), `${Date.now()}.jpg`)
    await new File(saved.uri).move(destination)
    return { status: 'saved', uri: destination.uri }
  } catch (error) {
    if (error instanceof PhotoError) throw error
    throw new PhotoError('That photo could not be saved. Try taking it again.')
  }
}

/** Deletes the file behind a photo. Safe to call when it has already gone. */
export function deletePhotoFile(uri: string): void {
  try {
    const file = new File(uri)
    if (file.exists) file.delete()
  } catch {
    // A photo the user removed from a job is gone either way; a stranded file
    // is not worth surfacing an error over.
  }
}

/**
 * Reads photos back as `data:` URIs for the invoice renderer, which has no
 * filesystem access.
 *
 * `base64Sync` and not `base64`: the latter is an async native function, and
 * awaiting it here would make the whole view model async for the sake of a
 * local file read. Calling it without awaiting was worse — every photo became
 * the string "[object Promise]", which is non-empty, so invoices went out with
 * a "Photos" heading above a blank page and nothing failed loudly.
 *
 * Missing or unreadable files are skipped rather than failing the invoice: a
 * lost photo must never be the reason someone cannot bill for their work.
 */
export function readPhotosAsDataUris(uris: string[]): string[] {
  const encoded: string[] = []
  for (const uri of uris) {
    try {
      const file = new File(uri)
      if (!file.exists) continue
      const base64 = file.base64Sync()
      if (typeof base64 !== 'string' || base64 === '') continue
      encoded.push(`data:image/jpeg;base64,${base64}`)
    } catch {
      continue
    }
  }
  return encoded
}
