import { useConfirmation } from './Confirmation';
import React, { useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Switch,
  SafeAreaView,
  StatusBar,
  Platform,
} from 'react-native';
import { Directory, File } from 'expo-file-system';
import { useSQLiteContext } from 'expo-sqlite';
import { version } from '../package.json';
import { resetCatalog, deleted, recover, retention, reminderThreshold } from '../data/activity';
import { ledger } from '../data/utang';
import { sales } from '../data/sales';
import { get, decodeBackup, encodeBackup, maxBytes, put, restore } from '../data/backup';
import { Palette } from '../theme';

export default function Settings({
  productCount,
  onRecover,
  settings,
  lastBackup,
  onBackup,
  onSave,
  onRestore,
  onClose,
}) {
  const db = useSQLiteContext();
  const { ask, overlay, dismiss } = useConfirmation();
  const c = React.useContext(Palette);
  const [name, setName] = useState(settings.name);
  const [inventory, setInventory] = useState(!!settings.inventory);
  const [dark, setDark] = useState(settings.dark);
  const [busy, setBusy] = useState(false);
  const [trash, setTrash] = useState([]);
  const [expanded, setExpanded] = useState(false);
  const [changes, setChanges] = useState(0);
  async function refresh() {
    setTrash(await deleted(db));
    setChanges(await get(db, 'changes', 0));
  }
  React.useEffect(() => {
    refresh().catch(() => Alert.alert('Cannot load recent changes'));
  }, [db]);
  async function bringBack(key) {
    try {
      await recover(db, key);
      await onRecover();
    } catch (error) {
      Alert.alert('Could not restore product', error.message);
    }
    await refresh();
  }
  function confirmReset() {
    ask(
      'Reset products?',
      `Move all ${productCount} products to Recently deleted and clear the basket and recent lookups? You can recover products individually for 30 days. Utang, sales history, store settings and saved backup files stay unchanged.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset products',
          style: 'destructive',
          onPress: () =>
            run(async () => {
              await resetCatalog(db);
              onRestore({ products: [], settings });
            }),
        },
      ],
    );
  }
  function erase(row) {
    ask(
      'Permanently delete?',
      row.item.name +
        ' and its price history will be removed from this device. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete forever',
          style: 'destructive',
          onPress: () =>
            run(async () => {
              await db.runAsync('DELETE FROM trash WHERE key=?', [row.key]);
              await refresh();
            }),
        },
      ],
    );
  }
  const dirty =
    inventory !== !!settings.inventory || name.trim() !== settings.name || dark !== settings.dark;
  const panel = { padding: 18, borderRadius: 18, backgroundColor: c.surface, gap: 14 };
  const label = { color: c.ink, fontSize: 16, fontWeight: '600' };
  const caption = { color: c.muted, lineHeight: 21 };
  function button(title, press, primary = false, disabled = false) {
    return (
      <TouchableOpacity
        accessibilityRole="button"
        disabled={busy || disabled}
        onPress={press}
        style={{
          backgroundColor: primary ? c.confirm : c.tint,
          opacity: busy || disabled ? 0.55 : 1,
          borderRadius: 12,
          padding: 14,
        }}
      >
        <Text style={{ ...label, textAlign: 'center', color: primary ? 'white' : c.primary }}>
          {title}
        </Text>
      </TouchableOpacity>
    );
  }
  async function run(action) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
    } catch (error) {
      if (!/cancel/i.test(String(error)))
        Alert.alert(
          'Could not complete action',
          'Check the backup format, folder permissions and available storage.',
        );
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    const next = { name: name.trim(), inventory, dark };
    await db.withExclusiveTransactionAsync(async (tx) => {
      await put(tx, 'settings', next);
      await put(tx, 'changes', (await get(tx, 'changes', 0)) + 1);
    });
    setChanges((n) => n + 1);
    onSave(next);
  }
  async function backup() {
    const products = await db.getAllAsync('SELECT * FROM products ORDER BY name ASC');
    const receipts = await sales(db);
    const entries = await ledger(db);
    if (!products.length && !receipts.length && !entries.length)
      return Alert.alert('No products, sales or utang to back up.');
    const text = encodeBackup(products, settings, receipts, entries);
    const date = JSON.parse(text).createdAt;
    const folder = await Directory.pickDirectoryAsync();
    const file = folder.createFile(
      'store-' + date.replace(/[:.]/g, '-') + '.json',
      'application/json',
    );
    await file.write(text);
    if (file.size > maxBytes || (await file.text()) !== text)
      throw new Error('Backup verification failed');
    await db.withExclusiveTransactionAsync(async (tx) => {
      await put(tx, 'lastBackup', date);
      await put(tx, 'changes', 0);
    });
    setChanges(0);
    onBackup(date);
    Alert.alert('Backup saved', products.length + ' products saved to ' + file.name);
  }
  async function choose() {
    const { result: file, canceled } = await File.pickFileAsync({ mimeTypes: 'application/json' });
    if (canceled) return;
    if (file.size > maxBytes) return Alert.alert('Backup exceeds 10 MB.');
    let data;
    try {
      data = decodeBackup(await file.text());
    } catch {
      return Alert.alert(
        'Invalid backup',
        'Choose a JSON backup created by this app. Nothing was changed.',
      );
    }
    ask(
      'Replace current catalog?',
      data.settings.name +
        ' · ' +
        data.products.length +
        ' products\n' +
        new Date(data.createdAt).toLocaleString() +
        (data.ledger
          ? '\nReplaces utang history with ' + data.ledger.length + ' entries.'
          : '\nKeeps existing utang history.') +
        (data.sales
          ? '\nReplaces sales history with ' + data.sales.length + ' sales.'
          : '\nOlder backup. Keeps sales history and resets stock.') +
        '\n\nThis replaces stock, products, barcodes, price history, favorites and settings, and clears the basket. Back up your current catalog first.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Restore',
          onPress: () =>
            run(async () => {
              await restore(db, data);
              onRestore(data);
              Alert.alert('Restore complete', data.products.length + ' products restored.');
            }),
        },
      ],
    );
  }
  return (
    <Modal
      visible
      animationType="slide"
      onRequestClose={() => {
        if (overlay) dismiss();
        else if (!busy) onClose();
      }}
    >
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: c.paper,
          paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
        }}
      >
        <StatusBar
          barStyle={c.night ? 'light-content' : 'dark-content'}
          backgroundColor={c.paper}
        />
        <View
          style={{
            padding: 18,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Text style={{ ...label, fontSize: 25, fontWeight: '800' }}>Settings</Text>
          <TouchableOpacity disabled={busy} onPress={onClose} hitSlop={10}>
            <Text style={{ ...label, color: dirty ? c.warning : c.success }}>
              {dirty ? 'Cancel' : 'Done'}
            </Text>
          </TouchableOpacity>
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={{ gap: 16, padding: 16, paddingBottom: 50 }}
        >
          <View style={panel}>
            <Text style={label}>Store name</Text>
            <Text style={caption}>
              This name appears at the top of the home screen inside the app.
            </Text>
            <TextInput
              accessibilityLabel="Store name"
              editable={!busy}
              value={name}
              maxLength={48}
              onChangeText={setName}
              style={{ ...label, padding: 14, borderRadius: 12, backgroundColor: c.paper }}
            />
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Text style={label}>Dark mode</Text>
              <Switch
                trackColor={{ true: c.fill, false: c.border }}
                accessibilityLabel="Dark mode"
                disabled={busy}
                value={dark}
                onValueChange={setDark}
              />
            </View>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Text style={label}>Inventory tracking</Text>
              <Switch
                accessibilityLabel="Inventory tracking"
                value={inventory}
                disabled={busy}
                onValueChange={setInventory}
                trackColor={{ true: c.fill, false: c.border }}
              />
            </View>
            <Text style={caption}>
              Set stock and low-stock alerts when editing a product. Turning this off keeps counts
              and pauses deductions. Sales history stays available.
            </Text>
            {button('Save settings', () => run(save), true, !dirty || !name.trim())}
          </View>
          <View style={panel}>
            <Text style={{ ...label, fontSize: 19 }}>Backup and restore</Text>
            {changes >= reminderThreshold && (
              <Text style={{ ...label, color: c.primary }}>
                Backup recommended · {changes} changes since your last backup or restore.
              </Text>
            )}
            <Text style={caption}>
              Save utang, stock, sales, products, barcodes, prices, history, favorites and settings
              as a JSON file. Choose a folder outside the app. The basket is temporary.
            </Text>
            <Text style={caption}>
              Last backup on this device ·{' '}
              {lastBackup ? new Date(lastBackup).toLocaleString() : 'Never'}
            </Text>
            {dirty && (
              <Text style={caption}>Save or cancel your changes before using backups.</Text>
            )}
            {busy && <Text style={caption}>Working…</Text>}
            {button('Save backup', () => run(backup), true, dirty)}
            {button('Restore from file', () => run(choose), false, dirty)}
          </View>
          <View style={panel}>
            {button('Recently deleted (' + trash.length + ')', () => setExpanded(!expanded))}
            {expanded && (
              <Text style={caption}>
                Items expire after 30 days. Deleted items stay on this device and are excluded from
                backups.
              </Text>
            )}
            {expanded &&
              trash.map((row) => (
                <View
                  key={row.key}
                  style={{ gap: 9, borderTopWidth: 1, borderColor: c.border, paddingTop: 12 }}
                >
                  <Text style={label}>
                    {row.item.name} · {row.item.unit_size}
                  </Text>
                  <Text style={caption}>
                    {row.item.brand} · ₱{Number(row.item.price).toFixed(2)} · Expires{' '}
                    {new Date(row.removed + retention).toLocaleDateString()}
                  </Text>
                  {button('Restore product', () => run(() => bringBack(row.key)), true)}
                  <TouchableOpacity disabled={busy} onPress={() => erase(row)}>
                    <Text style={{ color: c.warning, textAlign: 'center', padding: 12 }}>
                      Delete forever
                    </Text>
                  </TouchableOpacity>
                </View>
              ))}
          </View>
          {productCount > 0 && (
            <View style={panel}>
              <Text style={label}>Start fresh</Text>
              <Text style={caption}>
                Save a backup first if you want to restore the whole catalog later.
              </Text>
              <TouchableOpacity
                accessibilityRole="button"
                disabled={busy || dirty}
                onPress={confirmReset}
                style={{
                  backgroundColor: c.danger,
                  borderRadius: 12,
                  padding: 14,
                  opacity: busy || dirty ? 0.5 : 1,
                }}
              >
                <Text style={{ ...label, color: 'white', textAlign: 'center' }}>
                  Reset products
                </Text>
              </TouchableOpacity>
            </View>
          )}
          <Text style={caption}>Offline price lookup · Version {version}</Text>
        </ScrollView>
      </SafeAreaView>
      {overlay}
    </Modal>
  );
}
