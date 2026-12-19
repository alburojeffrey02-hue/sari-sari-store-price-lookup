import { initializeActivity } from './activity';
import initialProducts from './initialProducts.json';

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
    ['barcode', 'TEXT'],
    ['tiers', "TEXT NOT NULL DEFAULT '[]'"],
    ['history', "TEXT NOT NULL DEFAULT '[]'"],
  ]) {
    if (!columns.some((column) => column.name === key))
      await db.execAsync(`ALTER TABLE products ADD COLUMN ${key} ${type}`);
  }
  await db.execAsync('CREATE UNIQUE INDEX IF NOT EXISTS barcode_unique ON products(barcode)');
  if (!(await db.getFirstAsync("SELECT 1 FROM preferences WHERE key='initialized'"))) {
    await db.withTransactionAsync(async () => {
      const row = await db.getFirstAsync('SELECT COUNT(*) as count FROM products');
      if (row && row.count === 0) {
        for (const item of initialProducts) {
          await db.runAsync(
            'INSERT INTO products (name, brand, unit_size, price, category) VALUES (?, ?, ?, ?, ?)',
            [item.name, item.brand, item.unit_size, item.price, item.category],
          );
        }
      }
      await db.runAsync("INSERT OR IGNORE INTO preferences VALUES ('initialized','true')");
    });
  }
  await initializeActivity(db);
}
