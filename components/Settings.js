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
import { decodeBackup, encodeBackup, maxBytes, put, restore } from '../data/backup';
import { Palette } from '../theme';

export default function Settings({ settings, lastBackup, onBackup, onSave, onRestore, onClose }) {
  const db = useSQLiteContext();
  const c = React.useContext(Palette);
  const [name, setName] = useState(settings.name);
  const [dark, setDark] = useState(settings.dark);
  const [busy, setBusy] = useState(false);
  const dirty = name.trim() !== settings.name || dark !== settings.dark;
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
          backgroundColor: primary ? c.fill : c.mint,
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
    const next = { name: name.trim(), dark };
    await put(db, 'settings', next);
    onSave(next);
  }
  async function backup() {
    const products = await db.getAllAsync('SELECT * FROM products ORDER BY name ASC');
    if (!products.length) return Alert.alert('Add a product before backing up.');
    const text = encodeBackup(products, settings);
    const date = JSON.parse(text).createdAt;
    const folder = await Directory.pickDirectoryAsync();
    const file = folder.createFile(
      'store-' + date.replace(/[:.]/g, '-') + '.json',
      'application/json',
    );
    await file.write(text);
    if (file.size > maxBytes || (await file.text()) !== text)
      throw new Error('Backup verification failed');
    await put(db, 'lastBackup', date);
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
    Alert.alert(
      'Replace current catalog?',
      data.settings.name +
        ' · ' +
        data.products.length +
        ' products\n' +
        new Date(data.createdAt).toLocaleString() +
        '\n\nThis replaces products, barcodes, price history, favorites and settings, and clears the basket. Back up your current catalog first.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Restore',
          style: 'destructive',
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
        if (!busy) onClose();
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
            <Text style={{ ...label, color: c.primary }}>{dirty ? 'Cancel' : 'Done'}</Text>
          </TouchableOpacity>
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={{ gap: 16, padding: 16, paddingBottom: 50 }}
        >
          <View style={panel}>
            <Text style={label}>Store name</Text>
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
                accessibilityLabel="Dark mode"
                disabled={busy}
                value={dark}
                onValueChange={setDark}
              />
            </View>
            {button('Save settings', () => run(save), true, !dirty || !name.trim())}
          </View>
          <View style={panel}>
            <Text style={{ ...label, fontSize: 19 }}>Backup and restore</Text>
            <Text style={caption}>
              Save products, barcodes, prices, history, favorites and settings as a JSON file.
              Choose a folder outside the app. The basket is temporary.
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
          <Text style={caption}>Offline price lookup · Version {version}</Text>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
