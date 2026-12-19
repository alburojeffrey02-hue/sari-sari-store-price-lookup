import { low, stockLabel } from '../data/sales';
import { cents, deals } from '../pricing';
import { pesos } from '../catalog';
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, ScrollView } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Palette } from '../theme';

function ProductCard({
  tracking,
  item,
  onQuick,
  onLookup,
  onEdit,
  onFavorite,
  onAdd,
  quantity,
  list,
  width,
  fontScale,
}) {
  const c = React.useContext(Palette);
  const styles = React.useMemo(() => makeStyles(c), [c]);
  const priceColor = c.night ? c.ink : '#000000';
  const [details, setDetails] = React.useState(false);
  const scale = Math.max(1, fontScale);
  const bundles = deals(item);
  const showDetails = () => {
    onLookup(item.id);
    setDetails(true);
  };
  const bundleButtons = bundles.map((d) => (
    <TouchableOpacity
      key={d.qty}
      accessibilityRole="button"
      accessibilityLabel={`Add ${d.qty} units of ${item.name}`}
      onPress={() => {
        setDetails(false);
        onLookup(item.id);
        onAdd(item.id, d.qty);
      }}
      style={{
        minHeight: 44,
        justifyContent: 'center',
        borderTopWidth: 1,
        borderColor: c.border,
      }}
    >
      <Text style={{ color: c.primary, fontWeight: '700' }}>
        + {d.qty} for <Text style={{ color: priceColor }}>{pesos(d.amount)}</Text>
      </Text>
    </TouchableOpacity>
  ));
  const meta = [item.brand, item.unit_size || '1 pc'].filter(Boolean).join(' · ');
  return (
    <View style={[styles.card, { width }, quantity > 0 && styles.active]}>
      <View style={[styles.toolbar, !list && styles.gridToolbar]}>
        {list && <Text style={styles.category}>{item.category}</Text>}
        <TouchableOpacity
          style={styles.icon}
          accessibilityRole="checkbox"
          accessibilityLabel={`Favorite ${item.name}`}
          accessibilityState={{ checked: !!item.favorite }}
          onPress={() => onFavorite(item.id)}
        >
          <Text
            style={{
              fontSize: 24,
              color: item.favorite ? c.accent : c.muted,
            }}
          >
            {item.favorite ? '★' : '☆'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.icon}
          accessibilityLabel={`Edit ${item.name}`}
          accessibilityRole="button"
          onPress={() => onEdit(item)}
        >
          <Feather name="edit-2" color={c.muted} size={17} />
        </TouchableOpacity>
      </View>
      {!list && (
        <View
          style={{ minHeight: Math.ceil(32 * scale), justifyContent: 'center', marginBottom: 5 }}
        >
          <Text style={styles.category}>{item.category}</Text>
        </View>
      )}
      <View style={list && styles.row}>
        <View style={list && styles.grow}>
          {list ? (
            <>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.meta}>{meta}</Text>
              {bundleButtons}
            </>
          ) : (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={'Details for ' + item.name}
              onPress={showDetails}
            >
              <Text
                numberOfLines={2}
                style={[styles.name, { lineHeight: 20, height: Math.ceil(42 * scale) }]}
              >
                {item.name}
              </Text>
              <Text
                numberOfLines={1}
                style={[styles.meta, { height: Math.ceil(19 * scale), marginBottom: 0 }]}
              >
                {item.brand || 'Generic'}
              </Text>
              <View
                style={{
                  height: Math.ceil(24 * scale),
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <Text
                  numberOfLines={1}
                  style={{ flex: 1, fontSize: 13, color: c.ink, fontWeight: '600' }}
                >
                  {item.unit_size || '1 pc'}
                </Text>
                {bundles.length > 0 && (
                  <Text style={{ fontSize: 12, color: c.primary, fontWeight: '700' }}>Deals ›</Text>
                )}
              </View>
            </TouchableOpacity>
          )}
        </View>
        <Text
          accessibilityRole="button"
          accessibilityLabel={`Price of ${item.name}, ₱${item.price}`}
          accessibilityHint="Tap to remember, hold to edit price"
          onPress={() => onLookup(item.id)}
          onLongPress={() => onQuick(item)}
          adjustsFontSizeToFit
          numberOfLines={1}
          style={[
            styles.price,
            list ? styles.side : { height: Math.ceil(34 * scale) + 16, lineHeight: 32 },
          ]}
        >
          ₱{Number(item.price).toFixed(2)}
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Add ${item.name} to basket`}
          accessibilityHint={quantity ? quantity + ' already in basket' : undefined}
          style={[styles.add, list && styles.compact, quantity > 0 && styles.filled]}
          onPress={() => {
            onLookup(item.id);
            onAdd(item.id, 1);
          }}
        >
          <Feather name="plus" size={18} color={quantity ? 'white' : c.primary} />
          {(!list || quantity > 0) && (
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[styles.label, quantity > 0 && styles.white]}
            >
              {quantity ? (list ? quantity : quantity + ' in basket') : 'Basket'}
            </Text>
          )}
        </TouchableOpacity>
      </View>
      {tracking && (
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{ marginTop: 6, color: low(item) ? c.warning : c.muted, fontWeight: '700' }}
        >
          {stockLabel(item)}
        </Text>
      )}
      {details && (
        <Modal visible transparent onRequestClose={() => setDetails(false)} animationType="fade">
          <View
            style={{ flex: 1, justifyContent: 'center', padding: 22, backgroundColor: '#0008' }}
          >
            <View
              style={{
                maxHeight: '85%',
                backgroundColor: c.surface,
                borderRadius: 20,
                padding: 20,
              }}
            >
              <ScrollView>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.meta}>
                  {item.category} · {meta}
                </Text>
                <Text
                  style={{ color: priceColor, fontWeight: '800', fontSize: 24, marginVertical: 12 }}
                >
                  {pesos(cents(item.price))}
                </Text>
                {bundleButtons}
              </ScrollView>
              <TouchableOpacity
                style={[styles.add, { backgroundColor: c.confirm, marginTop: 12 }]}
                onPress={() => setDetails(false)}
              >
                <Text style={[styles.label, styles.white]}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}
export default React.memo(ProductCard);
const makeStyles = (c) =>
  StyleSheet.create({
    card: {
      backgroundColor: c.surface,
      paddingHorizontal: 12,
      paddingBottom: 12,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.border,
    },
    active: { borderColor: c.primary },
    toolbar: { flexDirection: 'row', alignItems: 'center', marginRight: -8 },
    gridToolbar: { justifyContent: 'space-between', marginLeft: -10 },
    category: {
      flexShrink: 1,
      marginRight: 'auto',
      color: c.primary,
      lineHeight: 16,
      fontSize: 12,
      fontWeight: '700',
    },
    icon: { height: 44, width: 44, justifyContent: 'center', alignItems: 'center' },
    row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
    grow: { flex: 1, minWidth: 104 },
    name: { fontWeight: '700', fontSize: 16, color: c.ink },
    meta: { fontSize: 13, color: c.muted, marginTop: 4, marginBottom: 6 },
    price: {
      fontSize: 25,
      fontWeight: '800',
      letterSpacing: -0.6,
      color: c.night ? c.ink : '#000000',
      marginTop: 'auto',
      paddingVertical: 8,
      fontVariant: ['tabular-nums'],
    },
    side: { marginTop: 0, maxWidth: '35%', fontSize: 22 },
    add: {
      minHeight: 44,
      flexDirection: 'row',
      gap: 4,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.tint,
      borderRadius: 12,
    },
    compact: { minWidth: 44, paddingHorizontal: 7 },
    filled: { backgroundColor: c.fill },
    label: { color: c.primary, fontWeight: '700', flexShrink: 1 },
    white: { color: 'white' },
  });
