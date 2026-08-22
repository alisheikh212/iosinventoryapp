import type { Config } from 'drizzle-kit'

/**
 * Migrations are generated with `npx drizzle-kit generate` and committed.
 * They are applied on app start by `src/db/client.ts`, never at build time —
 * the database lives on the user's device.
 */
export default {
  schema: './src/db/schema.ts',
  out: './src/db/migrations',
  dialect: 'sqlite',
  driver: 'expo',
} satisfies Config
