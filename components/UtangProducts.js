import React, { useState, useContext } from 'react';
import { Modal, View, Text, TextInput, TouchableOpacity, Alert } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Scanner from './Scanner';
import { Palette } from '../theme';
import { codeKey } from '../pricing';
import { filterProducts, adjust, pesos } from '../catalog';

export default function UtangProducts({ products, draft, setCounts }) {
  const c = useContext(Palette);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [scan, setScan] = useState(false);
  const change = (id, n) => setCounts((prev) => adjust(prev, id, n));
  const row = { flexDirection: 'row', alignItems: 'center', gap: 8 };
  const label = { color: c.primary, fontSize: 15, fontWeight: '700' };
  const action = {
    minHeight: 44,
    minWidth: 44,
    backgroundColor: c.tint,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  };
  const matches = filterProducts(products, 'All', search).filter(
    (p) => !draft.lines.some((l) => l.id === p.id),
  );
  function read(code) {
    setScan(false);
    const product = products.find((p) => p.barcode && codeKey(p.barcode) === codeKey(code));
    if (product) change(product.id, 1);
    else Alert.alert('Unknown barcode', 'Add this item on Home first or enter the amount instead.');
  }
  return (
    <View style={{ gap: 8 }}>
      {draft.lines.map((p) => (
        <View key={p.id} style={row}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.ink, fontWeight: '600' }}>
              {p.name} · {p.unit_size}
            </Text>
            <Text style={{ color: c.muted }}>{pesos(p.subtotal)}</Text>
          </View>
          <TouchableOpacity
            style={action}
            accessibilityRole="button"
            accessibilityLabel={'Decrease ' + p.name}
            onPress={() => change(p.id, -1)}
          >
            <Feather name="minus" size={17} color={c.primary} />
          </TouchableOpacity>
          <Text style={{ color: c.ink, fontWeight: '700' }}>{p.quantity}</Text>
          <TouchableOpacity
            style={action}
            accessibilityRole="button"
            accessibilityLabel={'Increase ' + p.name}
            onPress={() => change(p.id, 1)}
          >
            <Feather name="plus" size={17} color={c.primary} />
          </TouchableOpacity>
        </View>
      ))}
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={action}
      >
        <Text style={label}>
          {open
            ? 'Done choosing'
            : draft.lines.length
              ? 'Add more products'
              : '+ Add products (optional)'}
        </Text>
      </TouchableOpacity>
      {open && (
        <>
          <View style={row}>
            <TextInput
              style={{
                flex: 1,
                backgroundColor: c.paper,
                color: c.ink,
                padding: 12,
                borderRadius: 12,
              }}
              placeholderTextColor={c.muted}
              placeholder="Search products"
              accessibilityLabel="Search products for utang"
              value={search}
              onChangeText={setSearch}
            />
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Scan product for utang"
              style={action}
              onPress={() => setScan(true)}
            >
              <Feather name="camera" size={20} color={c.primary} />
            </TouchableOpacity>
          </View>
          {matches.slice(0, 5).map((p) => (
            <TouchableOpacity
              accessibilityRole="button"
              key={p.id}
              style={[row, { minHeight: 48 }]}
              onPress={() => {
                change(p.id, 1);
                setSearch('');
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.ink, fontWeight: '600' }}>{p.name}</Text>
                <Text style={{ color: c.muted }}>
                  {[p.brand, p.unit_size].filter(Boolean).join(' · ')}
                </Text>
              </View>
              <Text style={label}>+ ₱{Number(p.price).toFixed(2)}</Text>
            </TouchableOpacity>
          ))}
          {matches.length === 0 && (
            <Text style={{ color: c.muted }}>
              {products.length
                ? 'No more matches. Adjust selected quantities above.'
                : 'Add products on Home or just enter an amount.'}
            </Text>
          )}
          {matches.length > 5 && (
            <Text style={{ color: c.muted }}>Search to narrow the results.</Text>
          )}
        </>
      )}
      {scan && (
        <Modal visible onRequestClose={() => setScan(false)}>
          <Scanner onRead={read} onClose={() => setScan(false)} />
        </Modal>
      )}
    </View>
  );
}
