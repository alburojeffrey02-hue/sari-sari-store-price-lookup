import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Linking,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { validCode } from '../pricing';

export default function Scanner({ onClose, onRead }) {
  const [permission, request] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [failed, setFailed] = useState(false);
  const [manual, setManual] = useState('');
  const [invalid, setInvalid] = useState(false);
  const locked = useRef(false);
  function read(value) {
    if (locked.current) return;
    if (!validCode(value.trim())) return setInvalid(true);
    locked.current = true;
    onRead(value.trim());
  }
  function action(label, press) {
    return (
      <TouchableOpacity accessibilityRole="button" style={s.action} onPress={press}>
        <Text style={s.label}>{label}</Text>
      </TouchableOpacity>
    );
  }
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: '#083E38' }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.page}>
        <View style={s.row}>
          <Text style={[s.text, { fontSize: 22, fontWeight: '800' }]}>Scan barcode</Text>
          {action('Cancel', () => {
            locked.current = true;
            onClose();
          })}
        </View>
        {failed ? (
          <Text style={s.text}>Camera unavailable. Enter the code below.</Text>
        ) : permission?.granted ? (
          <>
            <CameraView
              style={{ height: 255 }}
              facing="back"
              enableTorch={torch}
              barcodeScannerSettings={{
                barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'itf14'],
              }}
              onMountError={() => setFailed(true)}
              onBarcodeScanned={({ data }) => read(data)}
            />
            <Text style={s.text}>Center one barcode in the camera view.</Text>
            {action(torch ? 'Turn flashlight off' : 'Turn flashlight on', () => setTorch(!torch))}
          </>
        ) : (
          <>
            <Text style={s.text}>
              Allow camera access to scan product barcodes, or type the code below.
            </Text>
            {permission &&
              (permission.canAskAgain
                ? action('Allow camera', async () => {
                    try {
                      await request();
                    } catch {
                      setFailed(true);
                    }
                  })
                : action('Open settings', () =>
                    Linking.openSettings().catch(() => setFailed(true)),
                  ))}
          </>
        )}
        <TextInput
          style={{ backgroundColor: 'white', color: '#122F2D', padding: 15, borderRadius: 12 }}
          placeholder="Enter barcode"
          placeholderTextColor="#536966"
          accessibilityLabel="Enter barcode"
          autoCapitalize="none"
          autoCorrect={false}
          value={manual}
          onChangeText={setManual}
          onSubmitEditing={() => read(manual)}
        />
        {invalid && <Text style={s.text}>Enter a barcode of 1–128 printable characters.</Text>}
        {action('Use code', () => read(manual))}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
const s = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingVertical: 60, gap: 15 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  text: { color: 'white', fontSize: 16 },
  action: { backgroundColor: '#FFD276', padding: 14, borderRadius: 14 },
  label: { fontWeight: '700', color: '#083E38', textAlign: 'center' },
});
