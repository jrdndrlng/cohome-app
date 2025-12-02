// app/screens/inventory/AddItemScreen.js
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, Image } from 'react-native';
import { useInventory } from '../../context/InventoryContext';
import { useHousehold } from '../../context/HouseholdContext';
import { useAuth } from '../../context/AuthContext';
import { useImagePicker } from '../../hooks/useImagePicker';
import colors from '../../theme/colors';

export default function AddItemScreen({ navigation }) {
  const { addItem } = useInventory();
  const { household } = useHousehold();
  const { user } = useAuth();
  const { pickFromLibrary, takePhoto } = useImagePicker();

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Other');
  const [quantity, setQuantity] = useState('1');
  const [notes, setNotes] = useState('');
  const [photo, setPhoto] = useState(null);
  const [saving, setSaving] = useState(false);

  const handlePick = async () => {
    const uri = await pickFromLibrary();
    if (uri) setPhoto(uri);
  };

  const handleTake = async () => {
    const uri = await takePhoto();
    if (uri) setPhoto(uri);
  };

  const handleSave = async () => {
    if (!name.trim()) return Alert.alert('Enter item name');

    setSaving(true);
    try {
      await addItem({
        name: name.trim(),
        ownerId: user.id,
        ownerName: user.name,
        category,
        quantity: parseInt(quantity, 10) || 1,
        notes,
        photo,
        shared: true,
      });
      navigation.goBack();
    } catch (e) {
      Alert.alert('Error', e.message || 'Could not add item');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.page}>
      <Text style={styles.header}>Add Item</Text>

      <TextInput placeholder="Item name" style={styles.input} value={name} onChangeText={setName} />

      <TextInput placeholder="Category (e.g. Kitchen)" style={styles.input} value={category} onChangeText={setCategory} />

      <TextInput placeholder="Quantity" style={styles.input} value={quantity} onChangeText={setQuantity} keyboardType="numeric" />

      <TextInput placeholder="Notes (optional)" style={[styles.input, { height: 90 }]} value={notes} onChangeText={setNotes} multiline />

      <View style={{ flexDirection:'row', marginTop:8, marginBottom:12 }}>
        <TouchableOpacity style={styles.photoBtn} onPress={handlePick}>
          <Text style={styles.photoText}>Choose Photo</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.photoBtn, { marginLeft: 8 }]} onPress={handleTake}>
          <Text style={styles.photoText}>Take Photo</Text>
        </TouchableOpacity>
      </View>

      {photo ? <Image source={{uri: photo}} style={{width:120,height:120,borderRadius:8,marginBottom:12}} /> : null}

      <TouchableOpacity style={[styles.saveBtn, saving && {opacity:0.7}]} onPress={handleSave} disabled={saving}>
        <Text style={styles.saveText}>{saving ? 'Saving...' : 'Save Item'}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex:1, backgroundColor: colors.background, padding:20 },
  header: { fontSize:24, fontWeight:'700', color: colors.text, marginBottom:12 },
  input: { backgroundColor: colors.card, padding:12, borderRadius:10, borderWidth:1, borderColor: colors.border, marginBottom:12 },
  photoBtn: { backgroundColor:'#fff', borderRadius:8, paddingVertical:10, paddingHorizontal:12, borderWidth:1, borderColor: colors.border },
  photoText: { color: colors.primaryDark, fontWeight:'600' },
  saveBtn: { backgroundColor: colors.primary, paddingVertical:14, borderRadius:10, alignItems:'center', marginTop:8 },
  saveText: { color:'#fff', fontWeight:'700' },
});
