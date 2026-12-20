import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput,
  TouchableOpacity, View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';
import { colors as c } from '../theme';
import { loadStore, finishSetup } from '../data/setup';

export default function StoreStartup({ Catalog }) {
  const db = useSQLiteContext();
  const [store, setStore] = useState();
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');

  useEffect(() => {
    let active = true;
    loadStore(db).then(
      (saved) => { if (active) setStore(saved); },
      () => { if (active) setError('Could not load your store settings.'); },
    );
    return () => { active = false; };
  }, [db, retry]);

  async function save(input) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      setStore(await finishSetup(db, input));
    } catch {
      setError('Could not save your settings. Please try again.');
      setBusy(false);
    }
  }

  if (store) return <Catalog initialSettings={store} />;
  const secondary = { color: c.primary, padding: 14, textAlign: 'center', fontWeight: '700' };
  const caption = { color: c.muted, fontSize: 16, lineHeight: 23 };
  const disabled = busy || !name.trim();
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ flex: 1, backgroundColor: c.surface }}>
      <ScrollView keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, paddingVertical: 52 }}>
        <View style={{ width: '100%', maxWidth: 440, alignSelf: 'center', gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Feather name="shopping-bag" size={26} color={c.primary} />
            <Text style={{ flexShrink: 1, fontSize: 24, fontWeight: '800', color: c.primary }}>TindaTala Personal</Text>
          </View>
          {error ? <Text accessibilityRole="alert" style={{ color: c.danger }}>{error}</Text> : null}
          {store === undefined ? (
            error ? (
              <TouchableOpacity accessibilityRole="button" onPress={() => {
                setError('');
                setRetry((n) => n + 1);
              }}>
                <Text style={secondary}>Try again</Text>
              </TouchableOpacity>
            ) : <ActivityIndicator color={c.primary} />
          ) : (
            <>
              <Text accessibilityRole="header" style={{ color: c.ink, fontSize: 30, fontWeight: '800' }}>
                What’s your store called?
              </Text>
              <Text style={caption}>This name appears above your products. You can change it anytime in Settings.</Text>
              <Text style={{ fontWeight: '700', color: c.ink, marginTop: 10 }}>Store name</Text>
              <TextInput accessibilityLabel="Store name" value={name} onChangeText={setName}
                editable={!busy} maxLength={48} autoCapitalize="words" placeholder="My Store"
                placeholderTextColor={c.muted} returnKeyType="done"
                onSubmitEditing={() => { if (!disabled) save(name); }}
                style={{ padding: 15, color: c.ink, backgroundColor: c.paper, borderRadius: 12, fontSize: 18 }} />
              <TouchableOpacity accessibilityRole="button" disabled={disabled} onPress={() => save(name)}
                style={{ padding: 16, borderRadius: 12, backgroundColor: disabled ? c.border : c.confirm }}>
                <Text style={{ color: disabled ? c.muted : c.surface, textAlign: 'center', fontWeight: '700', fontSize: 17 }}>
                  Continue
                </Text>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" disabled={busy} onPress={() => save()}>
                <Text style={secondary}>Skip</Text>
              </TouchableOpacity>
              <Text style={{ ...caption, textAlign: 'center' }}>Skip to use “My Store”.</Text>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
