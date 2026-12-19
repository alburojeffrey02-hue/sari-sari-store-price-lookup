import React from 'react';
import { Keyboard, ScrollView, Modal, Text, TouchableOpacity, View } from 'react-native';
import { Palette } from '../theme';

export function useConfirmation() {
  const [dialog, setDialog] = React.useState(null);
  const c = React.useContext(Palette);
  function ask(title, message, actions) {
    Keyboard.dismiss();
    setDialog({ title, message, actions });
  }
  function dismiss() {
    setDialog(null);
  }
  const overlay = dialog && (
    <Modal
      visible
      transparent
      animationType="fade"
      presentationStyle="overFullScreen"
      onRequestClose={dismiss}
    >
      <View
        accessibilityViewIsModal
        style={[
          { flex: 1, alignItems: 'center' },
          { backgroundColor: '#0009', justifyContent: 'center', padding: 24 },
        ]}
      >
        <View
          style={{
            maxHeight: '85%',
            maxWidth: 440,
            width: '100%',
            alignSelf: 'center',
            borderRadius: 20,
            backgroundColor: c.surface,
            overflow: 'hidden',
          }}
        >
          <ScrollView
            style={{ flexGrow: 0, flexShrink: 1 }}
            contentContainerStyle={{ padding: 20, gap: 16 }}
            keyboardShouldPersistTaps="handled"
          >
            <Text
              accessibilityRole="header"
              style={{ fontSize: 20, fontWeight: '800', color: c.ink }}
            >
              {dialog.title}
            </Text>
            <Text style={{ color: c.ink, fontSize: 16, lineHeight: 23 }}>{dialog.message}</Text>
            <View
              style={{ flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 8 }}
            >
              {dialog.actions.map((action) => {
                const cancel = action.style === 'cancel';
                return (
                  <TouchableOpacity
                    key={action.text}
                    accessibilityRole="button"
                    accessibilityLabel={'Confirm dialog ' + action.text}
                    onPress={() => {
                      dismiss();
                      action.onPress?.();
                    }}
                    style={{
                      backgroundColor: cancel
                        ? c.surface
                        : action.style === 'destructive'
                          ? c.danger
                          : c.confirm,
                      maxWidth: '100%',
                      padding: 14,
                      borderRadius: 12,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 15,
                        fontWeight: '700',
                        color: cancel ? c.warning : 'white',
                      }}
                    >
                      {action.text}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
  return { ask, overlay, dismiss };
}
