import { drizzle } from 'drizzle-orm/expo-sqlite'
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator'
import { openDatabaseSync } from 'expo-sqlite'
import migrations from './migrations/migrations'
import * as schema from './schema'

/**
 * The local SQLite database is the source of truth for the whole app. Reads and
 * writes are synchronous against the device — nothing here ever waits on the
 * network (docs/ARCHITECTURE.md §3).
 */

const DATABASE_NAME = 'invoicing.db'

const sqlite = openDatabaseSync(DATABASE_NAME, { enableChangeListener: true })

// Drizzle does not enable foreign key enforcement for us, and without it the
// ON DELETE relationships in the schema are decorative.
sqlite.execSync('PRAGMA foreign_keys = ON;')

export const db = drizzle(sqlite, { schema })

export type Database = typeof db

/**
 * Applies any pending migrations on app start. Returns the migration state so
 * the root layout can hold the UI until the schema is ready — rendering a
 * screen against a half-migrated database is how drafts get lost.
 */
export function useDatabaseMigrations() {
  return useMigrations(db, migrations)
}

/** Test/diagnostic helper. Never called from the UI. */
export function rawDatabase() {
  return sqlite
}
