/**
 * Rollback CLI: runs the .rollback.sql file for a given migration version.
 * Usage: node db/rollback.js 001
 */
import 'dotenv/config'
import fs from 'fs'
import path from 'path'
import pg from 'pg'

const { Pool } = pg
const pool = new Pool({ connectionString: process.env.DATABASE_URL })

const version = process.argv[2]
if (!version) {
    console.error('Usage: node db/rollback.js <version> e.g. node db/rollback.js 001')
    process.exit(1)
}

async function rollback() {
    const client = await pool.connect()
    const migrationsDir = path.join(import.meta.dirname, 'migrations')
    const files = fs.readdirSync(migrationsDir).filter((f) => f.startsWith(version) && f.includes('rollback'))

    if (!files.length) {
        console.error(`No rollback file found for version ${version}`)
        process.exit(1)
    }

    const file = files[0]
    console.log(`Rolling back: ${file}`)
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8')

    try {
        await client.query('BEGIN')
        await client.query(sql)
        await client.query(`DELETE FROM schema_migrations WHERE version LIKE '${version}%'`)
        await client.query('COMMIT')
        console.log(`✅ Rolled back ${version}`)
    } catch (e) {
        await client.query('ROLLBACK')
        console.error('Rollback failed:', e.message)
        process.exit(1)
    } finally {
        client.release()
        await pool.end()
    }
}

rollback()
