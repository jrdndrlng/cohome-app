// app/screens/BillsScreen.js
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import colors from '../theme/colors';

export default function BillsScreen({ navigation }) {
  return (
    <View style={styles.page}>
      <Text style={styles.header}>Bills</Text>
      <Text style={styles.sub}>This is a placeholder bills screen.</Text>

      <TouchableOpacity style={styles.btn} onPress={() => navigation.navigate('AddBill')}>
        <Text style={styles.btnText}>Add Bill</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex:1, backgroundColor: colors.background, padding:20 },
  header: { fontSize:28, fontWeight:'700', color: colors.text },
  sub: { color: colors.muted, marginTop:8 },
  btn: { marginTop:20, backgroundColor: colors.primary, padding:14, borderRadius:10, alignItems:'center' },
  btnText: { color:'#fff', fontWeight:'700' },
});
