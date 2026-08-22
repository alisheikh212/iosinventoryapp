import { Directory, Paths } from 'expo-file-system'
import { db } from '../client'
import { logError, logInfo } from '@/log'
import {
  business,
  customer,
  invoice,
  job,
  partItem,
  photo,
  setting,
  signature,
  vehicle,
  voiceJob,
  workItem,
} from '../schema'

/**
 * "Delete all my data" — required by the App Store, and its absence is a
 * rejection trigger (docs/PRD.md §11).
 *
 * It has to be honest. A user who taps this and then finds their photos still
 * on the device has been lied to, and for an app holding customer names, phone
 * numbers and registration plates that is the kind of lie that ends up in a
 * privacy complaint. So this removes the rows *and* the files, and reports what
 * it could not remove rather than claiming success.
 *
 * There is no undo, and there is no cloud copy to restore from — this app is
 * local-first, so deletion here is the end of the data. The confirmation that
 * guards it lives in the UI and says exactly that.
 */

/**
 * Children before parents: the schema has real foreign keys, and deleting a
 * customer that still has jobs pointing at it either fails or leaves orphans
 * depending on how the driver is configured. Neither is acceptable here.
 */
const TABLES_IN_ORDER = [
  { name: 'voiceJob', table: voiceJob },
  { name: 'signature', table: signature },
  { name: 'photo', table: photo },
  { name: 'partItem', table: partItem },
  { name: 'workItem', table: workItem },
  { name: 'invoice', table: invoice },
  { name: 'job', table: job },
  { name: 'vehicle', table: vehicle },
  { name: 'customer', table: customer },
  { name: 'business', table: business },
] as const

/** Directories the app writes user content into. */
const CONTENT_DIRECTORIES = ['photos', 'invoices']

export type DeletionResult = {
  /** True when every table and every file was removed. */
  complete: boolean
  /** Directories that could not be cleared, for an honest message to the user. */
  failedDirectories: string[]
}

export function deleteAllData(): DeletionResult {
  for (const { table } of TABLES_IN_ORDER) {
    db.delete(table).run()
  }

  // The settings table holds the anonymous install id alongside preferences.
  // It goes too: keeping an identifier that outlives a data deletion would make
  // the deletion partial in exactly the way the user did not agree to.
  db.delete(setting).run()

  const failedDirectories: string[] = []
  for (const name of CONTENT_DIRECTORIES) {
    try {
      const directory = new Directory(Paths.document, name)
      if (directory.exists) directory.delete()
    } catch (error) {
      failedDirectories.push(name)
      logError('db', `could not delete the ${name} directory`, error)
    }
  }

  logInfo('db', 'all local data deleted', { failedDirectories: failedDirectories.length })
  return { complete: failedDirectories.length === 0, failedDirectories }
}
