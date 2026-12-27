import { app } from 'electron'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

let database: DatabaseSync | undefined

export function initializeDatabase(): void {
  const directory = join(app.getPath('userData'), 'data')
  mkdirSync(directory, { recursive: true })
  const db = new DatabaseSync(join(directory, 'pos.sqlite'))

  try {
    db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;')
    db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)')

    if (!db.prepare('SELECT version FROM schema_migrations WHERE version = 1').get()) {
      db.exec('BEGIN IMMEDIATE')
      try {
        db.exec(`
          CREATE TABLE brands (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK(length(trim(name)) > 0)
          ) STRICT;
          CREATE TABLE categories (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK(length(trim(name)) > 0)
          ) STRICT;
          CREATE TABLE products (
            id INTEGER PRIMARY KEY,
            brand_id INTEGER NOT NULL REFERENCES brands(id) ON DELETE RESTRICT,
            category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
            name TEXT NOT NULL CHECK(length(trim(name)) > 0),
            design TEXT NOT NULL COLLATE NOCASE CHECK(length(trim(design)) > 0),
            UNIQUE(brand_id, category_id, design)
          ) STRICT;
          CREATE TABLE product_variants (
            id INTEGER PRIMARY KEY,
            product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
            color TEXT NOT NULL COLLATE NOCASE CHECK(length(trim(color)) > 0),
            size TEXT NOT NULL COLLATE NOCASE CHECK(length(trim(size)) > 0),
            barcode TEXT NOT NULL UNIQUE CHECK(length(trim(barcode)) > 0),
            purchase_price_paisa INTEGER NOT NULL CHECK(purchase_price_paisa >= 0),
            selling_price_paisa INTEGER NOT NULL CHECK(selling_price_paisa >= 0),
            stock INTEGER NOT NULL DEFAULT 0 CHECK(stock >= 0),
            low_stock_threshold INTEGER NOT NULL DEFAULT 2 CHECK(low_stock_threshold >= 0),
            active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
            UNIQUE(product_id, color, size)
          ) STRICT;
          INSERT INTO schema_migrations(version) VALUES (1);
        `)
        db.exec('COMMIT')
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    }
    database = db
    console.log('POS database ready')
  } catch (error) {
    db.close()
    throw error
  }
}

export function getDatabase(): DatabaseSync {
  if (!database) throw new Error('Database not initialized')
  return database
}

export function closeDatabase(): void {
  database?.close()
  database = undefined
}
