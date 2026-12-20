import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  FlatList,
  Alert,
  Keyboard,
  StatusBar,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import BottomNav from './components/BottomNav';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { Feather } from '@expo/vector-icons';
import { conflict, codeKey, saveProduct } from './pricing';
import QuickPrice from './components/QuickPrice';
import { remove } from './data/activity';
import Settings from './components/Settings';
import StoreStartup from './components/StoreStartup';
import { get } from './data/backup';
import { Palette, colors, night } from './theme';
import Utang from './components/Utang';
import { filterProducts } from './catalog';
import { initializeDatabase } from './data/database';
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
  const [products, setProducts] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  const [scanning, setScanning] = useState(false);
  const saving = React.useRef(false);
  function scan(code) {
    setScanning(false);
    const found = products.find((p) => codeKey(p.barcode) === codeKey(code));
    setSearchQuery(found ? code : '');
    if (!found) {
      setEditingProduct({ barcode: code });
      setModalVisible(true);
    }
  }
  const [tab, setTab] = useState('Home');
  function navigate(next) {
    Keyboard.dismiss();
    setTab(next);
  }
  const navigation = <BottomNav active={tab} onSelect={navigate} />;
  const visibleProducts = filterProducts(products, 'All', searchQuery);
  const loadProducts = useCallback(async () => {
    setProducts(await db.getAllAsync('SELECT * FROM products ORDER BY name ASC'));
  }, [db]);

  useEffect(() => {
    loadProducts();
    get(db, 'lastBackup', null).then(setLastBackup);
  }, [db, loadProducts]);

  const handleOpenAdd = useCallback(() => {
    setEditingProduct(null);
    setModalVisible(true);
  }, []);

  const handleOpenEdit = useCallback((item) => {
    setEditingProduct(item);
    setModalVisible(true);
  }, []);

  const renderProduct = useCallback(
    ({ item }) => (
      <ProductCard
        list={list}
        width={columns === 1 ? '100%' : Math.floor((gridWidth - 12 * (columns - 1)) / columns)}
        fontScale={fontScale}
        item={item}
        onEdit={handleOpenEdit}
        onQuick={setQuick}
      />
    ),
    [handleOpenEdit, list, columns, gridWidth, fontScale],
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
      await loadProducts();
    } catch {
      Alert.alert('Could not move product to Recently deleted.');
    }
  };

  return (
    <Palette.Provider value={c}>
      <SafeAreaView style={styles.container}>
        <StatusBar
          barStyle={c.night ? 'light-content' : 'dark-content'}
          backgroundColor={c.surface}
        />
        <View style={{ flex: 1, display: tab === 'Home' ? 'flex' : 'none' }}>
          <View style={styles.topSection}>
            <View style={styles.headerRow}>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={2} adjustsFontSizeToFit style={styles.storeTitle}>
                  {settings.name}
                </Text>
                <Text style={styles.subtitle}>TindaTala Personal</Text>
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

          {/* Catalog Body */}
          <View style={styles.bodySection}>
            <View style={styles.listHeader}>
              <Text numberOfLines={1} style={styles.sectionTitle}>
                Products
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
              key={columns}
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
                      : 'No matches. Try another search.'}
                  </Text>
                  <TouchableOpacity
                    style={styles.addBtn}
                    onPress={() => {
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
        </View>
        {tab === 'Utang' ? (
          <Utang products={products} onClose={() => navigate('Home')} navigation={navigation} />
        ) : (
          navigation
        )}
        {/* Add / Edit Modal */}
        {quick && (
          <QuickPrice
            item={quick}
            onClose={() => setQuick(null)}
            onSave={async (item) => {
              await saveProduct(db, item);
              setQuick(null);
              await loadProducts();
            }}
          />
        )}
        <ProductFormModal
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
            }}
            onClose={() => setOpen(false)}
            onRestore={(data) => {
              setProducts(data.products);
              setSettings(data.settings);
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
    <SafeAreaProvider>
      <SQLiteProvider databaseName="judithas_store.db" onInit={initializeDatabase}>
        <StoreStartup Catalog={StoreCatalogScreen} />
      </SQLiteProvider>
    </SafeAreaProvider>
  );
}

const makeStyles = (c) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.surface,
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
  });
