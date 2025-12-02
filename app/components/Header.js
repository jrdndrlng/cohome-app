// app/components/Header.js
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function Header({ title, subtitle }) {
  return (
    <View style={styles.root}>
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingVertical: 12 },
  title: { fontSize: 26, fontWeight: '700', color: '#1A1A1A' },
  subtitle: { marginTop: 4, color: '#6B7280' },
});
