import React, { useContext, useState, useEffect } from 'react';
import {
  FlatList,
  Modal,
  SafeAreaView,
  StatusBar,
  Platform,
  View,
  Text,
  TouchableOpacity,
} from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { Palette } from '../theme';
import { sales } from '../data/sales';
import { pesos } from '../catalog';

export default function SalesHistory({ onClose }) {
  const db = useSQLiteContext();
  const c = useContext(Palette);
  const [rows, setRows] = useState([]);
  const [empty, setEmpty] = useState('Loading sales…');
  const [selected, select] = useState(null);
  useEffect(() => {
    sales(db)
      .then((data) => {
        setRows(data);
        setEmpty('No sales yet. Complete a sale from the basket to see it here.');
      })
      .catch(() => setEmpty('Could not read sales. Close this screen and try again.'));
  }, [db]);
  const today = new Date().toDateString();
  const daily = rows.filter((r) => new Date(r.date).toDateString() === today);
  const label = { color: c.ink, fontSize: 16, fontWeight: '700' };
  const meta = { color: c.muted, lineHeight: 21 };
  const row = {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  };
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: c.paper,
          paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
        }}
      >
        <View style={{ ...row, paddingHorizontal: 18 }}>
          <Text style={{ ...label, fontSize: 23 }}>Sales history</Text>
          <TouchableOpacity accessibilityRole="button" onPress={onClose}>
            <Text style={{ color: c.primary, fontWeight: '700', paddingVertical: 18 }}>Close</Text>
          </TouchableOpacity>
        </View>
        <FlatList
          data={rows}
          contentContainerStyle={{ padding: 16, gap: 12 }}
          keyExtractor={(_, i) => String(i)}
          ListHeaderComponent={
            rows.length ? (
              <View style={{ backgroundColor: c.fill, borderRadius: 16, padding: 18, gap: 5 }}>
                <Text style={{ color: 'white' }}>
                  Today · {daily.length} {daily.length === 1 ? 'sale' : 'sales'}
                </Text>
                <Text style={{ fontSize: 28, color: 'white', fontWeight: '800' }}>
                  {pesos(daily.reduce((n, r) => n + r.total, 0))}
                </Text>
              </View>
            ) : null
          }
          ListEmptyComponent={<Text style={meta}>{empty}</Text>}
          renderItem={({ item, index }) => (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityState={{ expanded: selected === index }}
              onPress={() => select(selected === index ? null : index)}
              style={{ backgroundColor: c.surface, padding: 16, borderRadius: 16, gap: 8 }}
            >
              <View style={row}>
                <Text style={{ ...label, flex: 1 }}>{new Date(item.date).toLocaleString()}</Text>
                <Text style={label}>{pesos(item.total)}</Text>
              </View>
              <Text style={{ color: c.primary }}>
                {item.lines.reduce((n, l) => n + l.quantity, 0)} units ·{' '}
                {selected === index ? 'Hide receipt' : 'View receipt'}
              </Text>
              {selected === index && (
                <>
                  {item.lines.map((l, i) => (
                    <View key={i} style={row}>
                      <Text style={{ ...meta, flex: 1 }}>
                        {l.quantity} × {l.name} · {l.unit}
                        {'\n'}
                        {pesos(l.price)} each
                        {l.price * l.quantity > l.subtotal ? ' · Bundle applied' : ''}
                      </Text>
                      <Text style={label}>{pesos(l.subtotal)}</Text>
                    </View>
                  ))}
                  <Text style={meta}>
                    Cash {pesos(item.paid)} ·{' '}
                    {item.customer
                      ? 'Utang at sale · ' + item.customer + ' · ' + pesos(item.total - item.paid)
                      : 'Change ' + pesos(item.paid - item.total)}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          )}
        />
      </SafeAreaView>
    </Modal>
  );
}
