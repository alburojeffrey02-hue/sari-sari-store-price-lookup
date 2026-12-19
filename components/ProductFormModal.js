import { useConfirmation } from './Confirmation';
import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Palette } from '../theme';
import { CATEGORIES } from '../data/database';
import Scanner from './Scanner';
import { cashCents, pesos } from '../catalog';
import { validCode, deals, historyFor, validDeals } from '../pricing';

function describe(snapshot) {
  return [
    snapshot.unit + ' · ' + pesos(snapshot.amount),
    ...snapshot.deals.map((d) => d.qty + ' for ' + pesos(d.amount)),
  ].join(' / ');
}

export default function ProductFormModal({
  visible,
  lookup,
  tracking,
  scanToBasket,
  basket,
  product, // null when adding, object when editing
  onClose,
  onSave,
  onDelete,
}) {
  const { ask, overlay, dismiss } = useConfirmation();
  const c = React.useContext(Palette);
  const styles = React.useMemo(() => makeStyles(c), [c]);
  const isEditing = Boolean(product?.id);
  const [barcode, setBarcode] = useState('');
  const [scan, setScan] = useState(false);
  const [rows, setRows] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const events = React.useMemo(() => historyFor(product), [product]);
  function change(index, key, value) {
    setRows(rows.map((row, i) => (i === index ? { ...row, [key]: value } : row)));
  }
  function action(title, press) {
    return (
      <TouchableOpacity
        accessibilityRole="button"
        onPress={press}
        style={{
          paddingVertical: 14,
          paddingHorizontal: 10,
          backgroundColor: title === 'Remove' ? c.danger : c.tint,
          borderRadius: 12,
          marginBottom: 14,
        }}
      >
        <Text
          style={{
            color: title === 'Remove' ? 'white' : c.primary,
            textAlign: 'center',
            fontWeight: '700',
          }}
        >
          {title}
        </Text>
      </TouchableOpacity>
    );
  }

  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [unitSize, setUnitSize] = useState('');
  const [stock, setStock] = useState('');
  const [threshold, setThreshold] = useState('5');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('Food');
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);

  useEffect(() => {
    setStock(String(product?.stock ?? ''));
    setThreshold(String(product?.low_at ?? 5));
    setScan(false);
    setShowHistory(false);
    setBarcode(product?.barcode || '');
    setRows(
      deals(product).map((d) => ({ qty: String(d.qty), price: (d.amount / 100).toFixed(2) })),
    );
    if (product?.id) {
      setName(product.name);
      setBrand(product.brand || '');
      setUnitSize(product.unit_size || '');
      setPrice(String(product.price));
      setCategory(product.category || 'Food');
    } else {
      setName('');
      setBrand('');
      setUnitSize('');
      setPrice('');
      setCategory('Food');
    }
    setShowCategoryPicker(false);
  }, [product, visible]);

  const handleSavePress = () => {
    if (!name.trim()) {
      Alert.alert('Missing Info', 'Please enter a product name.');
      return;
    }
    if (barcode.trim() && !validCode(barcode.trim()))
      return Alert.alert('Invalid barcode', 'Use up to 128 printable characters.');
    const tiers = rows
      .map((r) => ({ qty: /^\d+$/.test(r.qty) ? Number(r.qty) : 0, amount: cashCents(r.price) }))
      .sort((a, b) => a.qty - b.qty);
    if (!validDeals(tiers))
      return Alert.alert(
        'Check bundle prices',
        'Enter unique quantities from 2 to 99,999 and a total price for each bundle.',
      );
    const amount = cashCents(price);
    if (amount === null) {
      Alert.alert('Invalid Price', 'Please enter a valid price in Pesos.');
      return;
    }

    if (tracking && ((stock && !/^\d{1,9}$/.test(stock)) || !/^\d{1,9}$/.test(threshold)))
      return Alert.alert('Check inventory', 'Use whole numbers from 0 to 999,999,999.');
    onSave({
      ...(tracking
        ? { stock: stock === '' ? null : Number(stock), low_at: Number(threshold) }
        : {}),
      id: product?.id,
      name: name.trim(),
      brand: brand.trim() || 'Generic',
      unit_size: unitSize.trim() || '1 piece',
      price: amount / 100,
      tiers: JSON.stringify(tiers),
      barcode: barcode.trim() || null,
      category,
    });
  };

  const handleDeletePress = () => {
    ask(
      'Delete Product',
      `Move "${product.name}" to Recently deleted? You can restore it in Settings for 30 days.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => onDelete(product.id),
        },
      ],
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={overlay ? dismiss : scan ? () => setScan(false) : onClose}
    >
      {lookup ? (
        <Scanner scanToBasket={scanToBasket} basket={basket} onRead={lookup} onClose={onClose} />
      ) : scan ? (
        <Scanner
          onRead={(value) => {
            setBarcode(value);
            setScan(false);
          }}
          onClose={() => setScan(false)}
        />
      ) : (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.overlay}
        >
          <View style={styles.sheet}>
            {/* Header */}
            <View style={styles.header}>
              <Text style={styles.title}>{isEditing ? 'Edit product' : 'New product'}</Text>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.formBody}>
              {product?.barcode && !isEditing && (
                <Text style={styles.label}>New barcode · {product.barcode}</Text>
              )}
              {/* PRODUCT NAME */}
              <Text style={styles.label}>PRODUCT NAME</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., Lucky Me! Pancit Canton"
                placeholderTextColor={c.muted}
                value={name}
                onChangeText={setName}
              />

              {/* BRAND & UNIT/SIZE ROW */}
              <View style={styles.row}>
                <View style={styles.halfCol}>
                  <Text style={styles.label}>BRAND</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g., Lucky Me!"
                    placeholderTextColor={c.muted}
                    value={brand}
                    onChangeText={setBrand}
                  />
                </View>
                <View style={styles.halfCol}>
                  <Text style={styles.label}>UNIT / SIZE</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g., 1 Pack, 3 pieces"
                    placeholderTextColor={c.muted}
                    value={unitSize}
                    onChangeText={setUnitSize}
                  />
                </View>
              </View>

              {/* PRICE & CATEGORY ROW */}
              <View style={styles.row}>
                <View style={styles.halfCol}>
                  <Text style={styles.label}>PRICE</Text>
                  <View style={styles.priceInputWrap}>
                    <Text style={styles.pesoSign}>₱</Text>
                    <TextInput
                      style={styles.priceInput}
                      placeholder="0.00"
                      placeholderTextColor={c.muted}
                      keyboardType="decimal-pad"
                      value={price}
                      onChangeText={setPrice}
                    />
                  </View>
                </View>

                <View style={styles.halfCol}>
                  <Text style={styles.label}>CATEGORY</Text>
                  <TouchableOpacity
                    style={styles.dropdownBtn}
                    onPress={() => setShowCategoryPicker(!showCategoryPicker)}
                  >
                    <Text style={styles.dropdownText} numberOfLines={1}>
                      {category}
                    </Text>
                    <Feather name="chevron-down" size={18} color={c.muted} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Category Options List */}
              {showCategoryPicker && (
                <View style={styles.categoryList}>
                  {CATEGORIES.map((cat) => (
                    <TouchableOpacity
                      key={cat}
                      style={[
                        styles.categoryOption,
                        category === cat && styles.categoryOptionSelected,
                      ]}
                      onPress={() => {
                        setCategory(cat);
                        setShowCategoryPicker(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.categoryOptionText,
                          category === cat && styles.categoryOptionTextSelected,
                        ]}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              <Text style={styles.label}>BARCODE · OPTIONAL</Text>
              <TextInput
                style={styles.input}
                accessibilityLabel="Product barcode"
                autoCapitalize="none"
                autoCorrect={false}
                value={barcode}
                onChangeText={setBarcode}
                placeholder="Enter code"
                placeholderTextColor={c.muted}
              />
              {action('Scan barcode', () => setScan(true))}
              {tracking && (
                <>
                  <Text style={styles.label}>STOCK ON HAND</Text>
                  <TextInput
                    style={styles.input}
                    accessibilityLabel="Stock on hand"
                    keyboardType="number-pad"
                    value={stock}
                    onChangeText={setStock}
                    placeholder="Leave blank to skip tracking"
                    placeholderTextColor={c.muted}
                  />
                  <Text style={styles.label}>ALERT AT OR BELOW</Text>
                  <TextInput
                    style={styles.input}
                    accessibilityLabel="Low stock threshold"
                    keyboardType="number-pad"
                    value={threshold}
                    onChangeText={setThreshold}
                  />
                  <Text style={{ color: c.muted, marginBottom: 12 }}>
                    Count selling units. Enter the new total after restocking. A blank stock count
                    turns off tracking for this item.
                  </Text>
                </>
              )}
              <Text style={styles.label}>BUNDLE PRICES</Text>
              <Text style={{ color: c.muted, marginBottom: 12 }}>
                Each quantity counts the unit above. For ₱2 per piece or 3 for ₱5, set the unit to 1
                piece, price to 2, then enter 3 and 5 below. The basket uses the lowest total.
              </Text>
              {rows.map((row, i) => (
                <View key={i} style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-start' }}>
                  <TextInput
                    accessibilityLabel={'Quantity ' + (i + 1)}
                    style={[styles.input, { flex: 1 }]}
                    placeholder="Qty"
                    placeholderTextColor={c.muted}
                    keyboardType="number-pad"
                    value={row.qty}
                    onChangeText={(v) => change(i, 'qty', v)}
                  />
                  <TextInput
                    accessibilityLabel={'Bundle price ' + (i + 1)}
                    style={[styles.input, { flex: 1.4 }]}
                    placeholder="₱ total"
                    placeholderTextColor={c.muted}
                    keyboardType="decimal-pad"
                    value={row.price}
                    onChangeText={(v) => change(i, 'price', v)}
                  />
                  {action('Remove', () => setRows(rows.filter((_, j) => j !== i)))}
                </View>
              ))}
              {rows.length < 30 &&
                action('+ Add bundle', () => setRows([...rows, { qty: '', price: '' }]))}
              {isEditing &&
                action('Price history (' + events.length + ')', () => setShowHistory(!showHistory))}
              {showHistory && !events.length && (
                <Text style={{ color: c.muted }}>No price changes recorded.</Text>
              )}
              {showHistory &&
                events.map((event, i) => (
                  <View key={i} style={{ marginBottom: 16 }}>
                    <Text style={styles.label}>{new Date(event.date).toLocaleString()}</Text>
                    <Text style={{ color: c.muted }}>Before · {describe(event.before)}</Text>
                    <Text style={{ color: c.ink }}>After · {describe(event.after)}</Text>
                  </View>
                ))}
            </ScrollView>

            {/* Footer Action Bar */}
            <View style={styles.footer}>
              {isEditing ? (
                <TouchableOpacity style={styles.deleteBtn} onPress={handleDeletePress}>
                  <Feather name="trash-2" size={16} color="#FFF" />
                  <Text style={styles.deleteText}>Delete</Text>
                </TouchableOpacity>
              ) : (
                <View />
              )}

              <View style={styles.rightActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={handleSavePress}>
                  <Text style={styles.saveText}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      )}
      {overlay}
    </Modal>
  );
}

const makeStyles = (c) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.55)',
      justifyContent: 'center',
      padding: 16,
    },
    sheet: {
      width: '100%',
      maxWidth: 520,
      alignSelf: 'center',
      backgroundColor: c.surface,
      borderRadius: 24,
      overflow: 'hidden',
      maxHeight: '88%',
    },
    header: {
      backgroundColor: c.dark,
      paddingHorizontal: 22,
      paddingVertical: 20,
    },
    title: {
      fontSize: 22,
      fontWeight: '800',
      color: 'white',
    },
    formBody: {
      padding: 22,
    },
    label: {
      fontSize: 12,
      fontWeight: '700',
      color: c.ink,
      marginBottom: 8,
      letterSpacing: 0.4,
    },
    input: {
      backgroundColor: c.paper,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 13,
      fontSize: 15,
      color: c.ink,
      marginBottom: 18,
    },
    row: {
      flexWrap: 'wrap',
      flexDirection: 'row',
      gap: 12,
    },
    halfCol: { minWidth: 126, flex: 1 },
    priceInputWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.paper,
      borderRadius: 12,
      paddingHorizontal: 14,
      marginBottom: 18,
    },
    pesoSign: {
      fontSize: 16,
      fontWeight: '700',
      color: c.ink,
      marginRight: 6,
    },
    priceInput: {
      flex: 1,
      paddingVertical: 13,
      fontSize: 15,
      color: c.ink,
    },
    dropdownBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: c.paper,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 13,
      marginBottom: 18,
    },
    dropdownText: {
      fontSize: 15,
      color: c.ink,
      flex: 1,
    },
    categoryList: {
      backgroundColor: c.surface,
      borderRadius: 12,
      padding: 6,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: c.border,
    },
    categoryOption: {
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: 8,
    },
    categoryOptionSelected: {
      backgroundColor: c.fill,
    },
    categoryOptionText: {
      fontSize: 14,
      color: c.ink,
      fontWeight: '500',
    },
    categoryOptionTextSelected: {
      color: '#FFF',
      fontWeight: '700',
    },
    footer: {
      flexWrap: 'wrap',
      gap: 8,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: c.paper,
      paddingHorizontal: 20,
      paddingVertical: 16,
    },
    rightActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    deleteBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.danger,
      paddingHorizontal: 14,
      paddingVertical: 14,
      borderRadius: 10,
      gap: 6,
    },
    deleteText: {
      color: '#FFF',
      fontWeight: '700',
      fontSize: 14,
    },
    cancelBtn: {
      backgroundColor: c.surface,
      paddingHorizontal: 18,
      paddingVertical: 14,
      borderRadius: 10,
    },
    cancelText: {
      color: c.warning,
      fontWeight: '600',
      fontSize: 14,
    },
    saveBtn: {
      backgroundColor: c.confirm,
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderRadius: 10,
    },
    saveText: {
      color: '#FFF',
      fontWeight: '700',
      fontSize: 15,
    },
  });
