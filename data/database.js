import { initializeActivity } from './activity.js';

export const CATEGORIES = [
  'Food',
  'Snacks',
  'Beverages',
  'Canned Goods',
  'Condiments & Cooking',
  'Personal Care',
  'Household',
  'Liquor',
];

export async function initializeDatabase(db) {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS utang (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, kind TEXT NOT NULL, amount INTEGER NOT NULL,
      note TEXT NOT NULL, date TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sales (id INTEGER PRIMARY KEY AUTOINCREMENT, receipt TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS preferences (key TEXT PRIMARY KEY,value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      brand TEXT,
      unit_size TEXT,
      price REAL NOT NULL,
      category TEXT NOT NULL
    );
  `);

  const columns = await db.getAllAsync('PRAGMA table_info(products)');
  if (!columns.some((column) => column.name === 'favorite')) {
    await db.execAsync('ALTER TABLE products ADD COLUMN favorite INTEGER NOT NULL DEFAULT 0');
  }

  for (const [key, type] of [
    ['stock', 'INTEGER'],
    ['low_at', 'INTEGER NOT NULL DEFAULT 5'],
    ['barcode', 'TEXT'],
    ['tiers', "TEXT NOT NULL DEFAULT '[]'"],
    ['history', "TEXT NOT NULL DEFAULT '[]'"],
  ]) {
    if (!columns.some((column) => column.name === key))
      await db.execAsync(`ALTER TABLE products ADD COLUMN ${key} ${type}`);
  }
  await db.execAsync('CREATE UNIQUE INDEX IF NOT EXISTS barcode_unique ON products(barcode)');
  await initializeActivity(db);
}
