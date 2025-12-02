// app/screens/SettingsScreen.js
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import colors from '../theme/colors';
import { useAuth } from '../context/AuthContext';

export default function SettingsScreen({ navigation }) {
  const { logout } = useAuth();

  const handleLogout = () => {
    Alert.alert('Log out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: () => logout() },
    ]);
  };

  return (
    <View style={styles.page}>
      <Text style={styles.header}>Settings</Text>

      <TouchableOpacity style={styles.row} onPress={() => navigation.navigate('Profile')}>
        <Text style={styles.rowLabel}>Profile</Text>
        <Text style={styles.rowArrow}>›</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.row} onPress={() => navigation.navigate('Household')}>
        <Text style={styles.rowLabel}>Household Settings</Text>
        <Text style={styles.rowArrow}>›</Text>
      </TouchableOpacity>

      <TouchableOpacity style={[styles.row, { marginTop: 30 }]} onPress={handleLogout}>
        <Text style={[styles.rowLabel, { color: colors.danger }]}>Log out</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background, padding: 20 },
  header: { fontSize: 28, fontWeight: '700', marginBottom: 20, color: colors.text },
  row: { paddingVertical: 16, borderBottomWidth: 1, borderColor: colors.border, flexDirection: 'row', justifyContent: 'space-between' },
  rowLabel: { fontSize: 16, color: colors.text },
  rowArrow: { color: colors.muted },
});
