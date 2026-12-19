import { useConfirmation } from './Confirmation';
import { CustomerField } from './Utang';
import { customerName } from '../data/utang';
import { cents } from '../pricing';
import React, { useState } from 'react';
import {
  Switch,
  Alert,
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

export default function Basket({ tracking, onCheckout, basket, onChange, onClose, onClear }) {
  const { ask, overlay, dismiss } = useConfirmation();
  const c = React.useContext(Palette);
  const styles = React.useMemo(() => makeStyles(c), [c]);
  const [cash, setCash] = useState('');
  const [credit, setCredit] = useState(false);
  const [name, setName] = useState('');
  const customer = credit ? customerName(name) : undefined;
  const paid = credit && !cash.trim() ? 0 : cashCents(cash);
  const difference = paid === null ? null : paid - basket.total;

  const lock = React.useRef(false);
  const [busy, setBusy] = useState(false);
  const short = tracking && basket.lines.find((l) => l.stock != null && l.quantity > l.stock);
  const blocked =
    busy ||
    !!short ||
    difference === null ||
    (credit ? !customer || difference >= 0 : difference < 0) ||
    !basket.count;
  function confirmSale() {
    if (blocked || lock.current) return;
    ask(
      'Complete sale?',
      pesos(basket.total) +
        (credit
          ? ' · Cash ' + pesos(paid) + '\nUtang for ' + customer + ': ' + pesos(-difference)
          : ' · Change ' + pesos(difference)) +
        (tracking ? '\nTracked stock will be deducted.' : ''),
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Complete sale',
          onPress: async () => {
            if (lock.current) return;
            lock.current = true;
            setBusy(true);
            try {
              await onCheckout(paid, customer);
            } catch (error) {
              lock.current = false;
              setBusy(false);
              Alert.alert('Sale was not saved', error.message);
            }
          },
        },
      ],
    );
  }
  function clear() {
    ask('Clear basket?', 'Remove all items and reset cash received?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: onClear },
    ]);
  }

  return (
    <Modal
      visible
      onRequestClose={() => {
        if (!lock.current) (overlay ? dismiss : onClose)();
      }}
      animationType="slide"
    >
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
          pointerEvents={busy ? 'none' : 'auto'}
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
                {tracking && line.stock != null && (
                  <Text style={{ color: line.stock < line.quantity ? c.warning : c.muted }}>
                    {line.stock} in stock
                  </Text>
                )}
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
              <View style={styles.line}>
                <Text style={styles.label}>Utang</Text>
                <Switch
                  accessibilityLabel="Utang"
                  value={credit}
                  onValueChange={setCredit}
                  trackColor={{ true: c.fill, false: c.border }}
                />
              </View>
              {credit && (
                <>
                  <CustomerField name={name} setName={setName} />
                  <Text style={{ color: c.muted }}>
                    Leave cash blank for full utang or enter a partial payment.
                  </Text>
                </>
              )}
              <Text style={styles.label}>Cash received (₱)</Text>
              <TextInput
                style={styles.input}
                value={cash}
                onChangeText={setCash}
                keyboardType="decimal-pad"
                placeholder="0.00"
                accessibilityLabel="Cash received"
              />
              {!credit && (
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
              )}
              {(credit || !!cash.trim()) && (
                <Text
                  accessibilityLiveRegion="polite"
                  style={[
                    styles.result,
                    (paid === null || (credit ? difference >= 0 : difference < 0)) &&
                      styles.warning,
                  ]}
                >
                  {paid === null
                    ? 'Enter a valid amount with up to two decimal places.'
                    : credit
                      ? difference < 0
                        ? 'Utang ' + pesos(-difference)
                        : 'Turn off Utang for a fully paid sale.'
                      : difference < 0
                        ? 'Still due ' + pesos(-difference)
                        : 'Change ' + pesos(difference)}
                </Text>
              )}
            </View>
            {short && (
              <Text accessibilityRole="alert" style={{ color: c.warning }}>
                Only {short.stock} left for {short.name}. Reduce the quantity or update stock.
              </Text>
            )}
            <TouchableOpacity
              accessibilityRole="button"
              disabled={blocked}
              onPress={confirmSale}
              style={{
                backgroundColor: blocked ? c.border : c.confirm,
                padding: 16,
                borderRadius: 12,
              }}
            >
              <Text
                style={{
                  color: blocked ? c.muted : 'white',
                  fontWeight: '800',
                  fontSize: 17,
                  textAlign: 'center',
                }}
              >
                {busy ? 'Saving…' : 'Complete sale'}
              </Text>
            </TouchableOpacity>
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
