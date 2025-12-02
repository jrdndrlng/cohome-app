// app/screens/inventory/ItemDetailsScreen.js
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, Alert, TextInput } from 'react-native';
import { useInventory } from '../../context/InventoryContext';
import colors from '../../theme/colors';

export default function ItemDetailsScreen({ route, navigation }) {
  const { id } = route.params || {};
  const { items, updateItem, deleteItem } = useInventory();
  const [item, setItem] = useState(null);
  const [qty, setQty] = useState('1');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    const found = items.find((i) => i.id === id);
    if (found) {
      setItem(found);
      setQty(String(found.quantity || 1));
      setNotes(found.notes || '');
    }
  }, [items, id]);

  if (!item) {
    return (
      <View style={styles.page}>
        <Text style={styles.notfound}>Item not found</Text>
      </View>
    );
  }

  const handleSave = async () => {
    try {
      await updateItem(item.id, { quantity: parseInt(qty, 10) || 1, notes });
      Alert.alert('Saved');
    } catch (e) {
      Alert.alert('Error', e.message || 'Could not save');
    }
  };

  const handleDelete = async () => {
    Alert.alert('Delete', 'Remove this item?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteItem(item.id);
          navigation.goBack();
        },
      },
    ]);
  };

  return (
    <View style={styles.page}>
      {item.photo ? <Image source={{uri: item.photo}} style={styles.photo} /> : null}
      <Text style={styles.title}>{item.name}</Text>
      <Text style={styles.sub}>{item.category} • {item.ownerName}</Text>

      <Text style={{marginTop:12, color: colors.muted}}>Quantity</Text>
      <TextInput style={styles.input} value={qty} onChangeText={setQty} keyboardType="numeric" />

      <Text style={{marginTop:12, color: colors.muted}}>Notes</Text>
      <TextInput style={[styles.input, {height:100}]} value={notes} onChangeText={setNotes} multiline />

      <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
        <Text style={styles.saveText}>Save</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.delBtn} onPress={handleDelete}>
        <Text style={styles.delText}>Delete Item</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex:1, backgroundColor: colors.background, padding:20 },
  notfound: { color: colors.muted },
  photo: { width:'100%', height:220, borderRadius:12, marginBottom:12 },
  title: { fontSize:22, fontWeight:'700', color: colors.text },
  sub: { color: colors.muted, marginTop:6 },
  input: { backgroundColor: colors.card, padding:12, borderRadius:10, borderWidth:1, borderColor: colors.border, marginTop:6 },
  saveBtn: { backgroundColor: colors.primary, padding:14, borderRadius:10, marginTop:18, alignItems:'center' },
  saveText: { color:'#fff', fontWeight:'700' },
  delBtn: { marginTop:12, backgroundColor:'#fff', borderWidth:1, borderColor: colors.danger, padding:12, borderRadius:10, alignItems:'center' },
  delText: { color: colors.danger, fontWeight:'700' },
});
