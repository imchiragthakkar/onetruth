/**
 * Migration runner: runs all SQL files in db/migrations/ in order.
 * Tracks applied migrations in a `schema_migrations` table.
 * Usage: node db/migrate.js
 */
import 'dotenv/config'
import fs from 'fs'
import path from 'path'
import pg from 'pg'

const { Pool } = pg
const pool = new Pool({ connectionString: process.env.DATABASE_URL })

async function migrate() {
    const client = await pool.connect()
    try {
        // Create migrations tracking table
        await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `)

        const migrationsDir = path.join(import.meta.dirname, 'migrations')
        const files = fs.readdirSync(migrationsDir)
            .filter((f) => f.match(/^\d{3}_.*\.sql$/) && !f.includes('rollback'))
            .sort()

        console.log(`Found ${files.length} migration file(s).`)

        for (const file of files) {
            const version = file.replace('.sql', '')
            const { rows } = await client.query(
                'SELECT version FROM schema_migrations WHERE version = $1', [version]
            )
            if (rows.length > 0) {
                console.log(`  ⏭  ${version} already applied`)
                continue
            }

            console.log(`  ⬆  Running ${version}…`)
            const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8')
            await client.query('BEGIN')
            await client.query(sql)
            await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [version])
            await client.query('COMMIT')
            console.log(`  ✅ ${version} applied`)
        }

        console.log('Migration complete.')
    } catch (e) {
        await client.query('ROLLBACK')
        console.error('Migration failed:', e.message)
        process.exit(1)
    } finally {
        client.release()
        await pool.end()
    }
}

migrate()
