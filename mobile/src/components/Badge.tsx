import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

const colors: Record<string, { bg: string; text: string }> = {
  PENDING: { bg: '#FEF3C7', text: '#92400E' },
  PAID: { bg: '#D1FAE5', text: '#065F46' },
  CANCELLED: { bg: '#FEE2E2', text: '#991B1B' },
  OPEN: { bg: '#DBEAFE', text: '#1E40AF' },
  LOCKED: { bg: '#FEF3C7', text: '#92400E' },
  COMPLETED: { bg: '#D1FAE5', text: '#065F46' },
  ADMIN: { bg: '#FEE2E2', text: '#991B1B' },
  INVENTORY: { bg: '#DBEAFE', text: '#1E40AF' },
  SALES: { bg: '#D1FAE5', text: '#065F46' },
};

interface Props {
  label: string;
}

export default function Badge({ label }: Props) {
  const color = colors[label] || { bg: '#F3F4F6', text: '#374151' };
  return (
    <View style={[styles.badge, { backgroundColor: color.bg }]}>
      <Text style={[styles.text, { color: color.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  text: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
});
