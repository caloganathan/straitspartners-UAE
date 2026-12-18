// Minimal in-memory stand-in for Cloudflare D1, backed by Node's built-in SQLite. Test use only.
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

class Stmt {
  private args: unknown[] = [];
  constructor(private db: DatabaseSync, private sql: string) {}
  bind(...a: unknown[]) {
    this.args = a;
    return this;
  }
  private prep() {
    // D1 uses ?1 ?2 style; node:sqlite understands them natively.
    return this.db.prepare(this.sql);
  }
  async run() {
    const r = this.prep().run(...(this.args as never[]));
    return { success: true, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
  }
  async first<T>() {
    return (this.prep().get(...(this.args as never[])) as T | undefined) ?? null;
  }
  async all<T>() {
    return { results: this.prep().all(...(this.args as never[])) as T[] };
  }
}

export function makeDb() {
  const db = new DatabaseSync(':memory:');
  const dir = path.join(process.cwd(), 'worker/migrations');
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.sql')).sort()) db.exec(fs.readFileSync(path.join(dir, f), 'utf8'));
  return {
    prepare: (sql: string) => new Stmt(db, sql),
    raw: db,
  } as unknown as D1Database & { raw: DatabaseSync };
}
