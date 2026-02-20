import { pool } from '../db/pool.js'

/**
 * wisdomRetrieval.js – GS-033
 * Server-side query helper used by the AI service to inject relevant wisdom into prompts.
 */

/**
 * Retrieve approved wisdom content matching given tags.
 *
 * @param {string[]} tags   - Tags to match (uses array-overlap / &&)
 * @param {number}   limit  - Max results (1–10)
 * @returns {Promise<WisdomEntry[]>}
 */
export async function findRelevantWisdom(tags = [], limit = 3) {
    if (!tags.length) return []
    const { rows } = await pool.query(
        `SELECT id, source_type, title, body, tags
       FROM wisdom_content
      WHERE approved = TRUE
        AND tags && $1::text[]
      ORDER BY RANDOM()
      LIMIT $2`,
        [tags, Math.min(limit, 10)]
    )
    return rows
}

/**
 * Format retrieved wisdom entries for injection into an LLM prompt.
 *
 * @param {WisdomEntry[]} entries
 * @returns {string}  — formatted as a citation block
 */
export function formatWisdomForPrompt(entries) {
    if (!entries.length) return ''
    return [
        '[RELEVANT WISDOM — cite by ID only, do not reproduce verbatim]',
        ...entries.map((e, i) =>
            `[${i + 1}] (${e.source_type}) "${e.title}": ${e.body.slice(0, 200)}…`
        ),
    ].join('\n')
}

/**
 * @typedef {object} WisdomEntry
 * @property {string}   id
 * @property {string}   source_type
 * @property {string}   title
 * @property {string}   body
 * @property {string[]} tags
 */
