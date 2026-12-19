import React, { useState, useContext } from 'react';
import {
  Modal,
  KeyboardAvoidingView,
  Platform,
  TextInput,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Palette } from '../theme';
import { cashCents } from '../catalog';

export default function QuickPrice({ item, onClose, onSave }) {
  const c = useContext(Palette);
  const [value, setValue] = useState(String(item.price));
  const amount = cashCents(value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function submit() {
    if (busy || amount === null) return;
    setBusy(true);
    try {
      await onSave({ ...item, price: amount / 100 });
    } catch {
      setBusy(false);
      setError(true);
    }
  }
  return (
    <Modal
      transparent
      visible
      onRequestClose={() => {
        if (!busy) onClose();
      }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1, backgroundColor: '#0009', justifyContent: 'center', padding: 22 }}
      >
        <View style={{ backgroundColor: c.surface, padding: 22, gap: 14, borderRadius: 20 }}>
          <Text style={{ fontSize: 21, fontWeight: '700', color: c.ink }}>Quick price edit</Text>
          <Text numberOfLines={3} style={{ color: c.muted }}>
            {item.name} · {item.unit_size} · ₱{Number(item.price).toFixed(2)}
          </Text>
          <TextInput
            accessibilityLabel="New price in pesos"
            autoFocus
            selectTextOnFocus
            keyboardType="decimal-pad"
            value={value}
            onChangeText={setValue}
            style={{
              fontSize: 25,
              backgroundColor: c.paper,
              color: c.ink,
              padding: 14,
              borderRadius: 12,
            }}
          />
          <Text style={{ color: c.muted }}>
            Only the base price changes. Bundle prices stay the same.
          </Text>
          {amount === null && (
            <Text style={{ color: c.warning }}>Enter a price with up to two decimal places.</Text>
          )}
          {error && <Text style={{ color: c.warning }}>Could not save. Please try again.</Text>}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <TouchableOpacity disabled={busy} onPress={onClose}>
              <Text style={{ color: c.warning, padding: 14 }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              disabled={busy || amount === null}
              style={{
                borderRadius: 12,
                backgroundColor: c.confirm,
                opacity: busy || amount === null ? 0.5 : 1,
              }}
              onPress={submit}
            >
              <Text style={{ color: 'white', padding: 14, fontWeight: '700' }}>Save price</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
