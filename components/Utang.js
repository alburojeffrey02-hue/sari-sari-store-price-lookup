import UtangProducts from './UtangProducts';
import { draftCharge } from '../data/personal';
import React, { useState, useContext, useEffect, useRef } from 'react';
import {
  Alert,
  BackHandler,
  ScrollView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { Palette } from '../theme';
import { accounts, customerKey, customerName, ledger, recordEntry } from '../data/utang';
import { cashCents, pesos } from '../catalog';
import { useConfirmation } from './Confirmation';

function CustomerField({ name, setName, rows }) {
  const c = useContext(Palette);
  const found = rows.find((a) => a.key === customerKey(name));
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ fontWeight: '700', color: c.ink }}>Customer name or nickname</Text>
      <TextInput
        value={name}
        accessibilityLabel="Customer name"
        maxLength={60}
        onChangeText={setName}
        placeholder="Use a unique name"
        placeholderTextColor={c.muted}
        style={{
          backgroundColor: c.paper,
          color: c.ink,
          padding: 14,
          borderRadius: 12,
          fontSize: 16,
        }}
      />
      {found ? (
        <Text style={{ color: c.primary }}>
          Existing customer · {found.name} · {pesos(found.balance)} due
        </Text>
      ) : (
        rows
          .filter((a) => customerKey(name) && a.key.includes(customerKey(name)))
          .slice(0, 4)
          .map((a) => (
            <TouchableOpacity
              key={a.key}
              accessibilityRole="button"
              onPress={() => setName(a.name)}
            >
              <Text style={{ color: c.primary, paddingVertical: 10 }}>
                {a.name} · {pesos(a.balance)}
              </Text>
            </TouchableOpacity>
          ))
      )}
    </View>
  );
}

export default function Utang({ onClose, navigation, products }) {
  const db = useSQLiteContext(),
    c = useContext(Palette);
  const { ask, overlay, dismiss } = useConfirmation();
  const [rows, setRows] = useState(null),
    [key, select] = useState(null),
    [kind, setKind] = useState(null);
  const [name, setName] = useState(''),
    [amount, setAmount] = useState(''),
    [note, setNote] = useState(''),
    [query, setQuery] = useState('');
  const [failed, setFailed] = useState(false),
    lock = useRef(false),
    [busy, setBusy] = useState(false);
  async function refresh() {
    try {
      setRows(accounts(await ledger(db)));
    } catch {
      setFailed(true);
    }
  }
  useEffect(() => {
    refresh();
  }, [db]);
  const current = rows?.find((r) => r.key === key);
  const payment = kind === 'payment';
  const [counts, setCounts] = useState({});
  const draft = React.useMemo(
    () => draftCharge(products, counts, amount, note),
    [products, counts, amount, note],
  );
  const value = payment ? cashCents(amount) : draft.amount;
  const invalid =
    !customerKey(name) || draft.tooLong || !value || (payment && value > current?.balance);
  function start(type) {
    setCounts({});
    setKind(type);
    setName(current?.name || '');
    setAmount('');
    setNote('');
  }
  function back() {
    if (lock.current) return;
    if (overlay) dismiss();
    else if (kind) setKind(null);
    else if (current) select(null);
    else onClose();
  }
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      back();
      return true;
    });
    return () => sub.remove();
  });
  function confirm() {
    if (invalid || lock.current) return;
    const target = customerName(name);
    const prior = rows.find((r) => r.key === customerKey(target))?.balance || 0;
    ask(
      payment ? 'Record payment?' : 'Add utang?',
      target +
        ' · ' +
        pesos(value) +
        (draft.memo ? '\n' + draft.memo : '') +
        '\nNew balance ' +
        pesos(prior + (payment ? -value : value)),
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Save',
          onPress: async () => {
            if (lock.current) return;
            lock.current = true;
            setBusy(true);
            try {
              await recordEntry(db, target, kind, value, draft.memo);
              await refresh();
              select(customerKey(target));
              setKind(null);
              setQuery('');
            } catch (e) {
              Alert.alert('Entry was not saved', e.message);
            } finally {
              lock.current = false;
              setBusy(false);
            }
          },
        },
      ],
    );
  }
  const title = { fontWeight: '800', fontSize: 19, color: c.ink };
  const meta = { color: c.muted, fontSize: 15, lineHeight: 21 };
  const card = { padding: 16, borderRadius: 16, backgroundColor: c.surface, gap: 10 };
  const field = {
    backgroundColor: c.paper,
    color: c.ink,
    padding: 14,
    borderRadius: 12,
    fontSize: 16,
  };
  const line = {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  };
  function button(label, press, save = false, disabled = false) {
    return (
      <TouchableOpacity
        accessibilityRole="button"
        disabled={disabled || busy}
        onPress={press}
        style={{
          backgroundColor: disabled ? c.border : save ? c.confirm : c.fill,
          padding: 14,
          borderRadius: 12,
        }}
      >
        <Text
          style={{
            textAlign: 'center',
            fontSize: 16,
            fontWeight: '700',
            color: disabled ? c.muted : 'white',
          }}
        >
          {label}
        </Text>
      </TouchableOpacity>
    );
  }
  const visible = rows?.filter((a) => a.key.includes(customerKey(query)));
  return (
    <>
      <View style={{ flex: 1, backgroundColor: c.paper }}>
        <View style={{ ...line, paddingHorizontal: 18, minHeight: 58 }}>
          <Text style={title}>
            {kind ? (payment ? 'Record payment' : 'Add utang') : 'Utang tracker'}
          </Text>
          {(kind || current) && (
            <TouchableOpacity accessibilityRole="button" onPress={back}>
              <Text
                style={{
                  paddingVertical: 18,
                  color: kind ? c.warning : c.primary,
                  fontWeight: '700',
                }}
              >
                {kind ? 'Cancel' : 'Back'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            key={kind || key || 'list'}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 60 }}
          >
            {failed ? (
              <Text style={meta}>Could not load balances. Close and reopen the tracker.</Text>
            ) : !rows ? (
              <Text style={meta}>Loading balances…</Text>
            ) : kind ? (
              <View style={card}>
                {current ? (
                  <>
                    <Text style={title}>{current.name}</Text>
                    <Text style={meta}>Outstanding · {pesos(current.balance)}</Text>
                  </>
                ) : (
                  <CustomerField rows={rows} name={name} setName={setName} />
                )}
                <Text style={title}>Amount (₱)</Text>
                <TextInput
                  style={field}
                  accessibilityLabel="Amount"
                  value={amount}
                  keyboardType="decimal-pad"
                  onChangeText={setAmount}
                  placeholder={draft.lines.length ? (draft.total / 100).toFixed(2) : '0.00'}
                  placeholderTextColor={c.muted}
                />
                {!payment && (
                  <>
                    {draft.lines.length > 0 && (
                      <Text style={meta}>
                        Products · {pesos(draft.total)}
                        {amount.trim()
                          ? ' · Clear the amount to use this total.'
                          : ' · Using this total.'}
                      </Text>
                    )}
                    <UtangProducts products={products} draft={draft} setCounts={setCounts} />
                  </>
                )}
                {payment && (
                  <TouchableOpacity
                    accessibilityRole="button"
                    onPress={() => setAmount((current.balance / 100).toFixed(2))}
                  >
                    <Text style={{ color: c.primary, paddingVertical: 10 }}>Pay full balance</Text>
                  </TouchableOpacity>
                )}
                {!!amount && (!value || (payment && value > current.balance)) && (
                  <Text style={{ color: c.warning }}>
                    Enter a positive amount{payment ? ' within the balance' : ''} with up to two
                    decimals.
                  </Text>
                )}
                <TextInput
                  style={field}
                  accessibilityLabel="Note"
                  value={note}
                  onChangeText={setNote}
                  maxLength={160}
                  placeholder="Optional note"
                  placeholderTextColor={c.muted}
                />
                {draft.tooLong && (
                  <Text style={{ color: c.warning }}>
                    Product details and note exceed 240 characters. Shorten the note or split this
                    entry.
                  </Text>
                )}
                {button(
                  payment ? 'Record payment' : 'Save utang' + (value ? ' · ' + pesos(value) : ''),
                  confirm,
                  true,
                  invalid,
                )}
              </View>
            ) : current ? (
              <>
                <View style={card}>
                  <Text style={title}>{current.name}</Text>
                  <Text style={{ ...title, color: current.balance ? c.primary : c.success }}>
                    {current.balance ? pesos(current.balance) + ' outstanding' : 'Fully paid'}
                  </Text>
                  {current.balance > 0 && button('Record payment', () => start('payment'), true)}
                  {button('Add utang', () => start('charge'))}
                </View>
                <Text style={title}>Account history</Text>
                {[...current.entries].reverse().map((e, i) => (
                  <View key={i} style={card}>
                    <View style={line}>
                      <Text style={{ ...title, fontSize: 16 }}>
                        {e.kind === 'sale'
                          ? 'Credit sale'
                          : e.kind === 'payment'
                            ? 'Payment'
                            : 'Utang'}
                      </Text>
                      <Text style={{ ...title, color: e.kind === 'payment' ? c.success : c.ink }}>
                        {e.kind === 'payment' ? '−' : '+'}
                        {pesos(e.amount)}
                      </Text>
                    </View>
                    {!!e.note && <Text style={meta}>{e.note}</Text>}
                    <Text style={meta}>{new Date(e.date).toLocaleString()}</Text>
                  </View>
                ))}
              </>
            ) : (
              <>
                <View style={{ ...card, backgroundColor: c.fill }}>
                  <Text style={{ color: 'white' }}>
                    Total outstanding · {rows.filter((a) => a.balance > 0).length} unpaid
                  </Text>
                  <Text style={{ ...title, fontSize: 30, color: 'white' }}>
                    {pesos(rows.reduce((n, r) => n + r.balance, 0))}
                  </Text>
                </View>
                {button('Add utang', () => start('charge'))}
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  accessibilityLabel="Search customers"
                  style={{ ...field, backgroundColor: c.surface }}
                  placeholder="Search customers"
                  placeholderTextColor={c.muted}
                />
                {!visible.length && (
                  <Text style={meta}>
                    {rows.length
                      ? 'No matching customers.'
                      : 'Tap Add utang to record a name and amount.'}
                  </Text>
                )}
                {visible.map((a) => (
                  <TouchableOpacity
                    accessibilityRole="button"
                    key={a.key}
                    style={{ ...card, ...line }}
                    onPress={() => select(a.key)}
                  >
                    <Text style={{ ...title, flex: 1, fontSize: 16 }}>{a.name}</Text>
                    <Text style={{ color: a.balance ? c.primary : c.success, fontWeight: '700' }}>
                      {a.balance ? pesos(a.balance) : 'Fully paid'} ›
                    </Text>
                  </TouchableOpacity>
                ))}
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
      {!kind && navigation}
      {overlay}
    </>
  );
}
