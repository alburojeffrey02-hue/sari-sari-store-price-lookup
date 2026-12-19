import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  FlatList,
  ScrollView,
  Alert,
  Keyboard,
  SafeAreaView,
  StatusBar,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { Feather } from '@expo/vector-icons';
import { conflict, codeKey, saveProduct } from './pricing';
import QuickPrice from './components/QuickPrice';
import { remember, recentIds, remove } from './data/activity';
import Settings from './components/Settings';
import StoreStartup from './components/StoreStartup';
import { get } from './data/backup';
import { Palette, colors, night } from './theme';
import { checkout, low } from './data/sales';
import Utang from './components/Utang';
import SalesHistory from './components/SalesHistory';
import Basket from './components/Basket';
import { adjust, filterProducts, summarize, pesos } from './catalog';
import { initializeDatabase, CATEGORIES } from './data/database';
import ProductCard from './components/ProductCard';
import ProductFormModal from './components/ProductFormModal';

function StoreCatalogScreen({ initialSettings }) {
  const { width, fontScale } = useWindowDimensions();
  const [settings, setSettings] = useState(initialSettings);
  const [lastBackup, setLastBackup] = useState(null);
  const [open, setOpen] = useState(false);
  const c = settings.dark ? night : colors;
  const styles = React.useMemo(() => makeStyles(c), [c]);
  const [list, setList] = useState(false);
  const [gridWidth, setGridWidth] = useState(width - 30);
  const columns = list
    ? 1
    : Math.min(5, Math.max(1, Math.floor((gridWidth + 12) / (156 * Math.max(1, fontScale)))));
  const db = useSQLiteContext();
  const [quick, setQuick] = useState(null);
  const [recent, setRecent] = useState([]);
  const track = useCallback(
    (id) => {
      remember(db, id)
        .then(setRecent)
        .catch(() => console.warn('Could not record recent lookup'));
    },
    [db],
  );
  const [products, setProducts] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  const [scanning, setScanning] = useState(false);
  const saving = React.useRef(false);
  function scan(code) {
    setScanning(false);
    setFilter('All');
    const found = products.find((p) => codeKey(p.barcode) === codeKey(code));
    setSearchQuery(found ? code : '');
    if (found) track(found.id);
    if (!found) {
      setEditingProduct({ barcode: code });
      setModalVisible(true);
    }
  }
  const [filter, setFilter] = useState('All');
  const [counts, setCounts] = useState({});
  const [utangOpen, setUtangOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [basketOpen, setBasketOpen] = useState(false);
  const tracking = !!settings.inventory;
  const lowItems = tracking ? products.filter(low) : [];
  const visibleProducts =
    filter === 'Low stock'
      ? filterProducts(lowItems, 'All', searchQuery)
      : filter === 'Recent'
        ? filterProducts(
            recent.map((id) => products.find((p) => p.id === id)).filter(Boolean),
            'All',
            searchQuery,
          )
        : filterProducts(products, filter, searchQuery);
  const onlyMatch =
    searchQuery.trim() && filter !== 'Recent' && visibleProducts.length === 1
      ? visibleProducts[0].id
      : null;
  useEffect(() => {
    if (!onlyMatch) return;
    const timer = setTimeout(() => track(onlyMatch), 650);
    return () => clearTimeout(timer);
  }, [onlyMatch, track]);
  const basket = summarize(products, counts);

  const loadProducts = useCallback(async () => {
    setProducts(await db.getAllAsync('SELECT * FROM products ORDER BY name ASC'));
  }, [db]);

  const toggleFavorite = useCallback(
    async (id) => {
      try {
        await db.runAsync('UPDATE products SET favorite = 1 - favorite WHERE id = ?', [id]);
        await loadProducts();
      } catch {
        Alert.alert('Could not update favorites', 'Please try again.');
      }
    },
    [db, loadProducts],
  );

  const changeQuantity = useCallback((id, delta) => {
    setCounts((previous) => adjust(previous, id, delta));
  }, []);

  useEffect(() => {
    loadProducts();
    recentIds(db).then(setRecent);
    get(db, 'lastBackup', null).then(setLastBackup);
  }, [db, loadProducts]);

  const handleOpenAdd = useCallback(() => {
    setEditingProduct(null);
    setModalVisible(true);
  }, []);

  const handleOpenEdit = useCallback(
    (item) => {
      track(item.id);
      setEditingProduct(item);
      setModalVisible(true);
    },
    [track],
  );

  const renderProduct = useCallback(
    ({ item }) => (
      <ProductCard
        tracking={tracking}
        list={list}
        width={columns === 1 ? '100%' : Math.floor((gridWidth - 12 * (columns - 1)) / columns)}
        fontScale={fontScale}
        quantity={counts[item.id] || 0}
        item={item}
        onEdit={handleOpenEdit}
        onQuick={setQuick}
        onLookup={track}
        onFavorite={toggleFavorite}
        onAdd={changeQuantity}
      />
    ),
    [
      tracking,
      track,
      handleOpenEdit,
      toggleFavorite,
      changeQuantity,
      list,
      columns,
      counts,
      gridWidth,
      fontScale,
    ],
  );

  const handleSaveProduct = async (data) => {
    if (saving.current) return;
    const duplicate = conflict(products, data);
    if (duplicate) {
      const sameCode = data.barcode && codeKey(data.barcode) === codeKey(duplicate.barcode);
      Alert.alert(
        sameCode ? 'Barcode already registered' : 'Duplicate product',
        duplicate.name +
          ' · ' +
          duplicate.brand +
          ' · ' +
          duplicate.unit_size +
          ' already exists. Check the name, brand, size or barcode.',
        [
          { text: 'Keep editing', style: 'cancel' },
          { text: 'Open existing', onPress: () => handleOpenEdit(duplicate) },
        ],
      );
      return;
    }
    saving.current = true;
    try {
      await saveProduct(db, data);
      setModalVisible(false);
      if (data.barcode && (!data.id || searchQuery === editingProduct?.barcode)) {
        setFilter('All');
        setSearchQuery(data.barcode);
      } else if (!data.barcode && editingProduct?.barcode === searchQuery) setSearchQuery('');
      await loadProducts();
    } catch {
      Alert.alert('Unable to save product', 'Check the barcode and try again.');
    } finally {
      saving.current = false;
    }
  };

  const handleDeleteProduct = async (id) => {
    try {
      await remove(db, id);
      setModalVisible(false);
      setRecent((ids) => ids.filter((x) => x !== id));
      setCounts((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      await loadProducts();
    } catch {
      Alert.alert('Could not move product to Recently deleted.');
    }
  };

  function scanToBasket(code) {
    const item = products.find((p) => p.barcode && codeKey(p.barcode) === codeKey(code));
    if (item) {
      changeQuantity(item.id, 1);
      track(item.id);
    }
    return item;
  }

  return (
    <Palette.Provider value={c}>
      <SafeAreaView style={styles.container}>
        <StatusBar
          barStyle={c.night ? 'light-content' : 'dark-content'}
          backgroundColor={c.surface}
        />
        <View style={styles.topSection}>
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text numberOfLines={2} adjustsFontSizeToFit style={styles.storeTitle}>
                {settings.name}
              </Text>
              <Text style={styles.subtitle}>SariScan</Text>
            </View>
            <TouchableOpacity
              accessibilityLabel="Settings"
              accessibilityRole="button"
              style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
              onPress={() => setOpen(true)}
            >
              <Feather name="settings" color={c.primary} size={22} />
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.addBtn}
              onPress={handleOpenAdd}
            >
              <Feather name="plus" size={18} color="white" />
              <Text style={styles.buttonText}>Add item</Text>
            </TouchableOpacity>
          </View>
          {/* Search Bar */}
          <View style={styles.searchBox}>
            <Feather name="search" size={18} color="#747D8C" />
            <TextInput
              style={styles.searchInput}
              placeholder="Try kape, gatas or 33g…"
              placeholderTextColor="#747D8C"
              value={searchQuery}
              onChangeText={setSearchQuery}
              accessibilityLabel="Search products, brands or categories"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                accessibilityLabel="Clear search"
                hitSlop={10}
                onPress={() => setSearchQuery('')}
              >
                <Feather name="x-circle" size={18} color="#A4B0BE" />
              </TouchableOpacity>
            )}
            <TouchableOpacity
              accessibilityLabel="Scan barcode"
              accessibilityRole="button"
              style={{ minHeight: 44, width: 40, alignItems: 'center', justifyContent: 'center' }}
              onPress={() => {
                Keyboard.dismiss();
                setScanning(true);
              }}
            >
              <Feather name="camera" size={23} color={c.primary} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ backgroundColor: c.paper }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.filters}
          >
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.chip}
              onPress={() => setHistoryOpen(true)}
            >
              <Text style={styles.chipText}>Sales history</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.chip}
              onPress={() => setUtangOpen(true)}
            >
              <Text style={styles.chipText}>Utang</Text>
            </TouchableOpacity>
            {['All', ...(tracking ? ['Low stock'] : []), 'Favorites', 'Recent', ...CATEGORIES].map(
              (label) => (
                <TouchableOpacity
                  key={label}
                  accessibilityRole="button"
                  accessibilityState={{ selected: filter === label }}
                  style={[
                    styles.chip,
                    label === 'Low stock' &&
                      lowItems.length > 0 && { borderColor: c.warning, borderWidth: 1 },
                    filter === label && styles.selected,
                  ]}
                  onPress={() => setFilter(label)}
                >
                  <Text style={filter === label ? styles.addBtnText : styles.chipText}>
                    {label === 'Low stock'
                      ? 'Low stock (' + lowItems.length + ')'
                      : label === 'Favorites'
                        ? '★ Favorites'
                        : label}
                  </Text>
                </TouchableOpacity>
              ),
            )}
          </ScrollView>
        </View>

        {/* Catalog Body */}
        <View style={styles.bodySection}>
          <View style={styles.listHeader}>
            <Text numberOfLines={1} style={styles.sectionTitle}>
              {filter === 'All' ? 'Products' : filter}
            </Text>
            <Text style={styles.itemCount}>{visibleProducts.length}</Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={list ? 'Grid view' : 'List view'}
              style={styles.switcher}
              onPress={() => setList(!list)}
            >
              <Feather name={list ? 'grid' : 'list'} size={19} color={c.primary} />
              <Text style={[styles.buttonText, { color: c.primary }]}>
                {list ? 'Grid' : 'List'}
              </Text>
            </TouchableOpacity>
          </View>

          <FlatList
            onLayout={(e) => setGridWidth(e.nativeEvent.layout.width)}
            key={filter + columns}
            columnWrapperStyle={columns > 1 ? styles.columns : undefined}
            keyboardShouldPersistTaps="handled"
            data={visibleProducts}
            keyExtractor={(item) => String(item.id)}
            numColumns={columns}
            contentContainerStyle={styles.gridContent}
            renderItem={renderProduct}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Feather name="search" size={28} color={c.muted} />
                <Text style={styles.emptyText}>
                  {!products.length
                    ? 'Your catalog is empty. Add your first product to get started.'
                    : filter === 'Low stock' && !lowItems.length
                      ? 'No tracked products are low. Edit a product to set its stock.'
                      : filter === 'Recent' && !searchQuery.trim()
                        ? 'Tap a price or scan a product to see your last 10 lookups here.'
                        : filter === 'Favorites' && !searchQuery.trim()
                          ? 'Tap a star on a product to save it here.'
                          : 'No matches. Try another category or search.'}
                </Text>
                <TouchableOpacity
                  style={styles.addBtn}
                  onPress={() => {
                    setFilter('All');
                    setSearchQuery('');
                    if (!products.length) handleOpenAdd();
                  }}
                >
                  <Text style={styles.buttonText}>
                    {products.length ? 'Show all products' : 'Add first product'}
                  </Text>
                </TouchableOpacity>
              </View>
            }
          />
        </View>

        {basket.count > 0 && (
          <TouchableOpacity style={styles.bar} onPress={() => setBasketOpen(true)}>
            <Feather name="shopping-bag" color="white" size={21} />
            <Text style={[styles.addBtnText, { flex: 1 }]}>View basket ({basket.count})</Text>
            <Text style={styles.addBtnText}>{pesos(basket.total)}</Text>
          </TouchableOpacity>
        )}
        {utangOpen && <Utang onClose={() => setUtangOpen(false)} />}
        {historyOpen && <SalesHistory onClose={() => setHistoryOpen(false)} />}
        {basketOpen && (
          <Basket
            tracking={tracking}
            onCheckout={async (paid, customer) => {
              const alerts = await checkout(db, basket, paid, tracking, customer);
              setBasketOpen(false);
              setCounts({});
              if (tracking)
                setProducts((prev) =>
                  prev.map((p) =>
                    p.stock != null && counts[p.id] ? { ...p, stock: p.stock - counts[p.id] } : p,
                  ),
                );
              Alert.alert(
                'Sale recorded',
                (customer
                  ? customer + ' · Utang ' + pesos(basket.total - paid)
                  : 'Change ' + pesos(paid - basket.total)) +
                  (alerts.length ? '\n\nLow stock\n' + alerts.join('\n') : ''),
              );
            }}
            basket={basket}
            onChange={changeQuantity}
            onClose={() => setBasketOpen(false)}
            onClear={() => {
              setCounts({});
              setBasketOpen(false);
            }}
          />
        )}

        {/* Add / Edit Modal */}
        {quick && (
          <QuickPrice
            item={quick}
            onClose={() => setQuick(null)}
            onSave={async (item) => {
              await saveProduct(db, item);
              setQuick(null);
              track(item.id);
              await loadProducts();
            }}
          />
        )}
        <ProductFormModal
          tracking={tracking}
          scanToBasket={scanToBasket}
          basket={basket}
          visible={modalVisible || scanning}
          lookup={scanning ? scan : null}
          product={editingProduct}
          onClose={() => {
            setScanning(false);
            setModalVisible(false);
          }}
          onSave={handleSaveProduct}
          onDelete={handleDeleteProduct}
        />
        {open && (
          <Settings
            productCount={products.length}
            onRecover={loadProducts}
            settings={settings}
            lastBackup={lastBackup}
            onBackup={setLastBackup}
            onSave={(next) => {
              setSettings(next);
              if (!next.inventory && filter === 'Low stock') setFilter('All');
            }}
            onClose={() => setOpen(false)}
            onRestore={(data) => {
              setRecent([]);
              setProducts(data.products);
              setSettings(data.settings);
              setCounts({});
              setFilter('All');
              setSearchQuery('');
              setOpen(false);
            }}
          />
        )}
      </SafeAreaView>
    </Palette.Provider>
  );
}

export default function App() {
  return (
    <SQLiteProvider databaseName="judithas_store.db" onInit={initializeDatabase}>
      <StoreStartup Catalog={StoreCatalogScreen} />
    </SQLiteProvider>
  );
}

const makeStyles = (c) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.surface,
      paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
    },
    topSection: { padding: 18, paddingTop: 10, gap: 16 },
    headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    storeTitle: { fontSize: 28, fontWeight: '900', letterSpacing: -1, color: c.ink },
    subtitle: { fontSize: 10, color: c.primary, letterSpacing: 2, fontWeight: '800', marginTop: 2 },
    addBtn: {
      backgroundColor: c.fill,
      borderRadius: 15,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 14,
      minHeight: 44,
    },
    buttonText: { fontWeight: '700', fontSize: 14, color: 'white' },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.paper,
      borderRadius: 15,
      paddingHorizontal: 14,
      gap: 9,
    },
    searchInput: { flex: 1, color: c.ink, minHeight: 48, fontSize: 16 },
    filters: { gap: 8, paddingHorizontal: 16, paddingTop: 14 },
    chip: {
      borderRadius: 24,
      paddingHorizontal: 16,
      minHeight: 44,
      justifyContent: 'center',
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
    },
    selected: { backgroundColor: c.fill, borderColor: c.primary },
    chipText: { color: c.muted, fontWeight: '600', fontSize: 15 },
    addBtnText: { fontSize: 15, fontWeight: '700', color: 'white' },
    bodySection: { flex: 1, backgroundColor: c.paper, paddingHorizontal: 15 },
    listHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
    sectionTitle: { fontWeight: '800', color: c.ink, fontSize: 19, flexShrink: 1 },
    itemCount: {
      color: c.primary,
      fontWeight: '700',
      backgroundColor: c.tint,
      paddingHorizontal: 9,
      paddingVertical: 3,
      borderRadius: 12,
    },
    switcher: {
      flexDirection: 'row',
      alignItems: 'center',
      marginLeft: 'auto',
      gap: 6,
      paddingHorizontal: 6,
      minHeight: 44,
    },
    columns: { gap: 12, justifyContent: 'flex-start' },
    gridContent: { paddingBottom: 32, gap: 12 },
    empty: { alignItems: 'center', gap: 14, padding: 24 },
    emptyText: { color: c.muted, textAlign: 'center', fontSize: 16 },
    bar: {
      backgroundColor: c.fill,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 19,
      paddingBottom: Platform.OS === 'android' ? 32 : 19,
    },
  });
