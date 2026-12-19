import { defaults, get, put } from './backup.js';

export async function loadStore(db) {
  const saved = await get(db, 'settings', null);
  if (saved) return saved;

  // Older installations could have products or activity without saved settings.
  const existing = await db.getFirstAsync(
    'SELECT 1 FROM products UNION ALL SELECT 1 FROM preferences UNION ALL SELECT 1 FROM trash LIMIT 1',
  );
  return existing ? defaults : null;
}

export async function finishSetup(db, input = defaults.name) {
  const name = input.trim();
  if (!name || name.length > 48) throw new Error('Invalid store name');
  const settings = { ...defaults, name };
  await put(db, 'settings', settings);
  return settings;
}
