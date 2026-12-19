import React from 'react';
import { View, TouchableOpacity, Text, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Palette } from '../theme';

const tabs = [
  ['Home', 'home'],
  ['Sales History', 'clock'],
  ['Utang', 'book-open'],
];
export default function BottomNav({ active, onSelect }) {
  const c = React.useContext(Palette);
  return (
    <View
      role="tablist"
      style={{
        flexDirection: 'row',
        backgroundColor: c.surface,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: c.border,
        paddingVertical: 5,
      }}
    >
      {tabs.map(([label, icon]) => {
        const selected = active === label;
        const color = selected ? c.primary : c.muted;
        return (
          <TouchableOpacity
            key={label}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            onPress={() => onSelect(label)}
            style={{
              flex: 1,
              minHeight: 56,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 3,
            }}
          >
            <View
              style={{
                paddingHorizontal: 18,
                paddingVertical: 4,
                borderRadius: 18,
                backgroundColor: selected ? c.tint : 'transparent',
              }}
            >
              <Feather name={icon} size={20} color={color} />
            </View>
            <Text
              style={{
                fontSize: 12,
                textAlign: 'center',
                color,
                fontWeight: selected ? '800' : '600',
              }}
            >
              {label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
