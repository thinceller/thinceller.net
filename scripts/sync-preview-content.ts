/**
 * Replaces the posts, tags, and media in the preview database and bucket with the
 * published posts and all tags and media from production. Drafts and revisions are
 * left out. It also copies the users' profiles and marks EmDash as set up, so that
 * the same Google login opens the admin in Previews.
 *
 * The preview database needs its tables first: EmDash creates them on the first
 * request to any Preview.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  PREVIEW_BUCKET,
  PREVIEW_DATABASE,
  PRODUCTION_BUCKET,
  PRODUCTION_DATABASE,
} from '../cloudflare.config.ts';

type Row = Record<string, string | number | null>;

const cf = (...args: string[]) =>
  execFileSync('cf', args, {
    maxBuffer: 1024 ** 3,
    stdio: ['ignore', 'pipe', 'inherit'],
  });

const query = (databaseId: string, sql: string): Row[] => {
  const output = JSON.parse(
    cf('d1', 'query', databaseId, '--sql', sql).toString(),
  );
  return output[0].results;
};

const literal = (value: string | number | null) =>
  typeof value === 'string'
    ? `'${value.replaceAll("'", "''")}'`
    : String(value);

const insert = (table: string, row: Row) => {
  const columns = Object.keys(row).map((name) => `"${name}"`);
  const values = Object.values(row).map(literal);
  query(
    PREVIEW_DATABASE.id,
    `INSERT INTO ${table} (${columns}) VALUES (${values})`,
  );
};

const PUBLISHED = `status = 'published' AND deleted_at IS NULL`;

const production = (sql: string) => query(PRODUCTION_DATABASE.id, sql);
const taxonomies = production('SELECT * FROM taxonomies ORDER BY parent_id');
const media = production(`SELECT * FROM media WHERE status = 'ready'`);
const posts = production(`SELECT * FROM ec_posts WHERE ${PUBLISHED}`);
const postTaxonomies = production(
  `SELECT * FROM content_taxonomies WHERE collection = 'posts'
     AND entry_id IN (SELECT id FROM ec_posts WHERE ${PUBLISHED})`,
);
const users = production(
  'SELECT id, email, name, role, email_verified FROM users WHERE disabled = 0',
);

query(PREVIEW_DATABASE.id, 'DELETE FROM users');
for (const row of users) insert('users', row);
query(
  PREVIEW_DATABASE.id,
  `INSERT INTO options (name, value) VALUES ('emdash:setup_complete', 'true')
     ON CONFLICT (name) DO UPDATE SET value = excluded.value`,
);

for (const table of ['content_taxonomies', 'ec_posts', 'media', 'taxonomies']) {
  query(PREVIEW_DATABASE.id, `DELETE FROM ${table}`);
}

for (const row of taxonomies) insert('taxonomies', row);
for (const row of media) {
  insert('media', { ...row, author_id: null, folder_id: null });
}
for (const row of posts) {
  insert('ec_posts', {
    ...row,
    author_id: null,
    primary_byline_id: null,
    live_revision_id: null,
    draft_revision_id: null,
  });
}
for (const row of postTaxonomies) insert('content_taxonomies', row);

const directory = mkdtempSync(join(tmpdir(), 'preview-media-'));
try {
  for (const { storage_key, mime_type } of media) {
    const key = String(storage_key);
    const file = join(directory, 'object');
    writeFileSync(
      file,
      cf('r2', 'objects', 'get', key, '--bucket-name', PRODUCTION_BUCKET),
    );
    cf(
      ...['r2', 'objects', 'put', key, '--bucket-name', PREVIEW_BUCKET],
      ...['--content-type', String(mime_type), '--file', file],
    );
  }
} finally {
  rmSync(directory, { recursive: true });
}

console.log(`Copied ${posts.length} posts and ${media.length} media files.`);
