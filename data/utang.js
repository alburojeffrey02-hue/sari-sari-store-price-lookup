// Ledger amounts are integer centavos. Entries stay in insertion order.
export const customerName = (value) =>
  typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
export const customerKey = (value) => customerName(value).toLowerCase();
export function accounts(entries) {
  const grouped = new Map();
  let total = 0;
  for (const e of entries) {
    const key = customerKey(e?.name);
    if (
      !key ||
      key.length > 60 ||
      typeof e.date !== 'string' ||
      !Number.isFinite(Date.parse(e.date)) ||
      !['sale', 'charge', 'payment'].includes(e.kind) ||
      !Number.isSafeInteger(e.amount) ||
      e.amount <= 0 ||
      typeof e.note !== 'string' ||
      e.note.length > 240
    )
      throw Error('Invalid utang entry.');
    const account = grouped.get(key) || {
      key,
      name: customerName(e.name),
      balance: 0,
      entries: [],
    };
    const change = e.kind === 'payment' ? -e.amount : e.amount;
    account.balance += change;
    total += change;
    if (account.balance < 0) throw Error('Payment exceeds the remaining balance.');
    if (!Number.isSafeInteger(total)) throw Error('Amount is too large.');
    account.entries.push(e);
    grouped.set(key, account);
  }
  return [...grouped.values()].sort(
    (a, b) => b.balance - a.balance || a.name.localeCompare(b.name),
  );
}

export async function ledger(db) {
  return db.getAllAsync('SELECT name,kind,amount,note,date FROM utang ORDER BY id');
}
export async function insertEntry(tx, e) {
  await tx.runAsync('INSERT INTO utang(name,kind,amount,note,date) VALUES(?,?,?,?,?)', [
    e.name,
    e.kind,
    e.amount,
    e.note,
    e.date,
  ]);
}
export async function recordEntry(db, name, kind, amount, note = '') {
  if (!['charge', 'payment'].includes(kind)) throw Error('Invalid entry type.');
  const entry = {
    name: customerName(name),
    kind,
    amount,
    note: note.trim(),
    date: new Date().toISOString(),
  };
  await db.withExclusiveTransactionAsync(async (tx) => {
    accounts([...(await ledger(tx)), entry]);
    await insertEntry(tx, entry);
    await tx.runAsync(
      "INSERT INTO preferences(key,value) VALUES('changes','1') ON CONFLICT(key) DO UPDATE SET value=CAST(value AS INTEGER)+1",
    );
  });
}
