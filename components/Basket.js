import { useConfirmation } from './Confirmation';
import { cents } from '../pricing';
import React, { useState } from 'react';
import {
  StatusBar,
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
import { Palette } from '../theme';
import { cashCents, pesos } from '../catalog';

export default function Basket({ basket, onChange, onClose, onClear }) {
  const { ask, overlay, dismiss } = useConfirmation();
  const c = React.useContext(Palette);
  const styles = React.useMemo(() => makeStyles(c), [c]);
  const [cash, setCash] = useState('');
  const paid = cashCents(cash);
  const difference = paid === null ? null : paid - basket.total;

  function clear() {
    ask('Clear basket?', 'Remove all items and reset cash received?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: onClear },
    ]);
  }

  return (
    <Modal visible onRequestClose={overlay ? dismiss : onClose} animationType="slide">
      <SafeAreaView
        style={[
          styles.page,
          { paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0 },
        ]}
      >
        <StatusBar
          barStyle={c.night ? 'light-content' : 'dark-content'}
          backgroundColor={c.paper}
        />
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
                <Text style={{ color: c.muted }}>
                  {line.unit_size || '1 pc'} · ₱{Number(line.price).toFixed(2)} each
                </Text>
                {line.subtotal < line.quantity * cents(line.price) && (
                  <Text style={{ color: c.primary, fontWeight: '700' }}>
                    Bundle savings {pesos(line.quantity * cents(line.price) - line.subtotal)}
                  </Text>
                )}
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
              <Text style={[styles.heading, { color: c.primary, fontSize: 26 }]}>
                Total {pesos(basket.total)}
              </Text>
              <Text style={styles.label}>Cash received (₱)</Text>
              <TextInput
                style={styles.input}
                value={cash}
                onChangeText={setCash}
                keyboardType="decimal-pad"
                placeholder="0.00"
                accessibilityLabel="Cash received"
              />
              <View style={styles.quick}>
                {[50, 100, 200, 500, 1000]
                  .filter((n) => n * 100 >= basket.total)
                  .slice(0, 3)
                  .map((n) => (
                    <TouchableOpacity
                      key={n}
                      style={styles.note}
                      accessibilityRole="button"
                      onPress={() => setCash(String(n))}
                    >
                      <Text style={styles.noteText}>₱{n}</Text>
                    </TouchableOpacity>
                  ))}
                <TouchableOpacity
                  style={styles.note}
                  accessibilityRole="button"
                  onPress={() => setCash((basket.total / 100).toFixed(2))}
                >
                  <Text style={styles.noteText}>Exact</Text>
                </TouchableOpacity>
              </View>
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
      {overlay}
    </Modal>
  );
}

const makeStyles = (c) =>
  StyleSheet.create({
    quick: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 6 },
    note: {
      backgroundColor: c.tint,
      minHeight: 44,
      justifyContent: 'center',
      paddingHorizontal: 12,
      borderRadius: 12,
    },
    noteText: { color: c.primary, fontWeight: '700' },
    page: { flex: 1, backgroundColor: c.paper },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 18,
      backgroundColor: c.surface,
      flexWrap: 'wrap',
    },
    heading: { fontSize: 22, fontWeight: '800', color: c.ink },
    action: { color: c.primary, fontSize: 16, fontWeight: '700', paddingVertical: 16 },
    list: { padding: 16, gap: 12, paddingBottom: 48 },
    card: { backgroundColor: c.surface, padding: 16, borderRadius: 18, gap: 6 },
    name: { color: c.ink, fontSize: 17, fontWeight: '700' },
    line: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 6, flexWrap: 'wrap' },
    step: {
      width: 44,
      height: 44,
      backgroundColor: c.tint,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    amount: { color: c.primary, marginLeft: 'auto', fontWeight: '700', fontSize: 18 },
    label: { marginTop: 12, color: c.ink },
    input: {
      backgroundColor: c.paper,
      borderRadius: 12,
      padding: 14,
      fontSize: 20,
      color: c.ink,
    },
    result: { fontSize: 19, fontWeight: '700', color: c.success, marginTop: 6 },
    warning: { color: c.warning },
  });
