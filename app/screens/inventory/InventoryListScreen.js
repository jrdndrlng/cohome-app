// app/screens/inventory/InventoryListScreen.js
import React from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
import { useInventory } from '../../context/InventoryContext';
import { Ionicons } from '@expo/vector-icons';
import colors from '../../theme/colors';

export default function InventoryListScreen({ navigation }) {
  const { items, loading } = useInventory();

  const renderItem = ({ item }) => (
    <TouchableOpacity style={styles.card} onPress={() => navigation.navigate('ItemDetails', { id: item.id })}>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{item.name}</Text>
        <Text style={styles.sub}>{item.category} • {item.ownerName || 'Unknown'}</Text>
      </View>

      <View style={{ alignItems: 'flex-end' }}>
        <Text style={styles.qty}>x{item.quantity}</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.page}>
      <View style={styles.headerRow}>
        <Text style={styles.header}>Inventory</Text>
        <TouchableOpacity style={styles.addBtn} onPress={() => navigation.navigate('AddItem')}>
          <Text style={styles.addText}>+ Add</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <Text style={styles.loading}>Loading…</Text>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => i.id}
          renderItem={renderItem}
          ListEmptyComponent={<Text style={styles.empty}>No items yet — add one.</Text>}
          contentContainerStyle={{ paddingBottom: 40 }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex:1, backgroundColor: colors.background, padding:20 },
  headerRow: { flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginBottom:12 },
  header: { fontSize:28, fontWeight:'700', color: colors.text },
  addBtn: { backgroundColor: colors.primary, paddingHorizontal:12, paddingVertical:8, borderRadius:8 },
  addText: { color:'#fff', fontWeight:'700' },
  loading: { color: colors.muted, marginTop:20 },
  empty: { color: colors.muted, marginTop:20, textAlign:'center' },
  card: { flexDirection:'row', alignItems:'center', padding:14, backgroundColor: colors.card, borderRadius:12, marginBottom:12, borderWidth:1, borderColor: colors.border },
  title: { fontWeight:'600', color: colors.text },
  sub: { color: colors.muted, marginTop:4 },
  qty: { fontWeight:'700', color: colors.primary },
});
