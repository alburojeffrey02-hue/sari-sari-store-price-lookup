import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { cashCents, pesos } from '../catalog';

export default function Basket({ basket, onChange, onClose, onClear }) {
  const [cash, setCash] = useState('');
  const paid = cashCents(cash);
  const difference = paid === null ? null : paid - basket.total;

  function clear() {
    Alert.alert('Clear basket?', 'Remove all items and reset cash received?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: onClear },
    ]);
  }

  return (
    <Modal visible onRequestClose={onClose} animationType="slide">
      <SafeAreaView style={styles.page}>
        <KeyboardAvoidingView
          style={styles.page}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.row}>
            <Text style={styles.heading}>Basket ({basket.count})</Text>
            <TouchableOpacity onPress={onClose}>
              <Text style={styles.action}>Back to store</Text>
            </TouchableOpacity>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.list}>
            {basket.lines.map((line) => (
              <View key={line.id} style={styles.card}>
                <Text style={styles.name}>{line.name}</Text>
                <Text>
                  {line.unit_size || '1 pc'} · ₱{Number(line.price).toFixed(2)} each
                </Text>
                <View style={styles.line}>
                  <TouchableOpacity
                    style={styles.step}
                    accessibilityLabel={'Decrease ' + line.name}
                    onPress={() => (basket.count === 1 ? onClear() : onChange(line.id, -1))}
                  >
                    <Text style={styles.name}>−</Text>
                  </TouchableOpacity>
                  <Text style={styles.name}>{line.quantity}</Text>
                  <TouchableOpacity
                    style={styles.step}
                    accessibilityLabel={'Increase ' + line.name}
                    onPress={() => onChange(line.id, 1)}
                  >
                    <Text style={styles.name}>+</Text>
                  </TouchableOpacity>
                  <Text style={styles.amount}>{pesos(line.subtotal)}</Text>
                </View>
              </View>
            ))}
            <View style={styles.card}>
              <Text style={styles.heading}>Total {pesos(basket.total)}</Text>
              <Text style={styles.label}>Cash received (₱)</Text>
              <TextInput
                style={styles.input}
                value={cash}
                onChangeText={setCash}
                keyboardType="decimal-pad"
                placeholder="0.00"
                accessibilityLabel="Cash received"
              />
              {!!cash.trim() && (
                <Text
                  accessibilityLiveRegion="polite"
                  style={[styles.result, (paid === null || difference < 0) && styles.warning]}
                >
                  {paid === null
                    ? 'Enter a valid amount with up to two decimal places.'
                    : difference < 0
                      ? 'Still due ' + pesos(-difference)
                      : 'Change ' + pesos(difference)}
                </Text>
              )}
            </View>
            <TouchableOpacity onPress={clear}>
              <Text style={[styles.action, styles.warning, { textAlign: 'center' }]}>
                Clear basket
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F2F4F7' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    backgroundColor: 'white',
    flexWrap: 'wrap',
  },
  heading: { fontSize: 22, fontWeight: '800', color: '#18273B' },
  action: { color: '#1258A8', fontSize: 16, fontWeight: '700', paddingVertical: 16 },
  list: { padding: 16, gap: 12, paddingBottom: 48 },
  card: { backgroundColor: 'white', padding: 16, borderRadius: 18, gap: 6 },
  name: { fontSize: 17, fontWeight: '700' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 6, flexWrap: 'wrap' },
  step: {
    width: 44,
    height: 44,
    backgroundColor: '#E8F2FF',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amount: { marginLeft: 'auto', fontWeight: '700', fontSize: 18 },
  label: { marginTop: 12, color: '#344256' },
  input: {
    backgroundColor: '#F2F4F7',
    borderRadius: 12,
    padding: 14,
    fontSize: 20,
    color: '#18273B',
  },
  result: { fontSize: 19, fontWeight: '700', color: '#08704B', marginTop: 6 },
  warning: { color: '#AD351C' },
});
