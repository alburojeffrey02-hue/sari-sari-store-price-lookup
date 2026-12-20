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
import { Palette } from '../theme';
import { validCode } from '../pricing';

export default function Scanner({ onClose, onRead }) {
  const c = React.useContext(Palette);
  const textStyle = [s.text, { color: c.ink }];
  const [permission, request] = useCameraPermissions();
  const [facing, setFacing] = useState('back');
  const [torch, setTorch] = useState(false);
  const [failed, setFailed] = useState(false);
  const [manual, setManual] = useState('');
  const [invalid, setInvalid] = useState(false);
  function switchCamera() {
    setTorch(false);
    setFailed(false);
    setFacing((side) => (side === 'back' ? 'front' : 'back'));
  }
  const locked = useRef(false);
  function read(value) {
    if (locked.current) return;
    if (!validCode(value.trim())) return setInvalid(true);
    setInvalid(false);
    locked.current = true;
    onRead(value.trim());
  }
  function action(label, press) {
    return (
      <TouchableOpacity
        accessibilityRole="button"
        style={[
          s.action,
          {
            backgroundColor:
              label === 'Cancel'
                ? c.danger
                : ['Done', 'Use code', 'Allow camera'].includes(label)
                  ? c.confirm
                  : c.fill,
          },
        ]}
        onPress={press}
      >
        <Text style={s.label}>{label}</Text>
      </TouchableOpacity>
    );
  }
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.night ? c.paper : c.surface }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.page}>
        <View style={s.row}>
          <Text style={[textStyle, { fontSize: 22, fontWeight: '800' }]}>Scan barcode</Text>
          {action('Cancel', () => {
            locked.current = true;
            onClose();
          })}
        </View>
        {failed ? (
          <Text style={textStyle}>
            {permission?.granted
              ? (facing === 'front' ? 'Front' : 'Rear') +
                ' camera unavailable. Try the other camera or enter the code below.'
              : 'Camera unavailable. Enter the code below.'}
          </Text>
        ) : permission?.granted ? (
          <>
            <CameraView
              style={{ height: 255 }}
              facing={facing}
              enableTorch={facing === 'back' && torch}
              barcodeScannerSettings={{
                barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'itf14'],
              }}
              onMountError={() => setFailed(true)}
              onBarcodeScanned={({ data }) => read(data)}
            />
            <Text style={textStyle}>Center one barcode in the camera view.</Text>
          </>
        ) : (
          <>
            <Text style={textStyle}>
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
        {permission?.granted && (
          <View style={{ gap: 10 }}>
            {action(facing === 'back' ? 'Use front camera' : 'Use rear camera', switchCamera)}
            {!failed &&
              facing === 'back' &&
              action(torch ? 'Turn flashlight off' : 'Turn flashlight on', () => setTorch(!torch))}
          </View>
        )}
        <TextInput
          style={{
            backgroundColor: c.night ? c.surface : c.paper,
            color: c.ink,
            padding: 15,
            borderRadius: 12,
          }}
          placeholder="Enter barcode"
          placeholderTextColor={c.muted}
          accessibilityLabel="Enter barcode"
          autoCapitalize="none"
          autoCorrect={false}
          value={manual}
          onChangeText={setManual}
          onSubmitEditing={() => read(manual)}
        />
        {invalid && <Text style={textStyle}>Enter a barcode of 1–128 printable characters.</Text>}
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
  text: { fontSize: 16 },
  action: { padding: 14, borderRadius: 14 },
  label: { fontWeight: '700', color: 'white', textAlign: 'center' },
});
