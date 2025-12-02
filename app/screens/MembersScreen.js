// app/screens/AddMemberScreen.js
import React, { useState, useContext } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { HouseholdContext } from '../context/HouseholdContext';

export default function AddMemberScreen({ navigation }) {
  const { addMember } = useContext(HouseholdContext);
  const [name, setName] = useState('');
  const [role, setRole] = useState('Member');

  const onAdd = () => {
    if (!name.trim()) {
      Alert.alert('Name required', 'Please enter the member name.');
      return;
    }

    const newMember = {
      id: `m${Date.now()}`,
      name: name.trim(),
      role: role || 'Member',
      active: true,
    };

    addMember(newMember);
    navigation.goBack();
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Full Name</Text>
      <TextInput style={styles.input} placeholder="e.g. Sam Taylor" value={name} onChangeText={setName} />

      <Text style={styles.label}>Role</Text>
      <TextInput style={styles.input} placeholder="e.g. Member, Owner" value={role} onChangeText={setRole} />

      <TouchableOpacity style={styles.saveBtn} onPress={onAdd}>
        <Text style={styles.saveTxt}>Add Member</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#F7F9FC' },
  label: { marginTop: 12, color: '#6B7280', fontWeight: '600' },
  input: { backgroundColor: '#fff', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#E6EDF8', marginTop: 8 },
  saveBtn: { marginTop: 24, backgroundColor: '#3A7AFE', padding: 14, borderRadius: 12, alignItems: 'center' },
  saveTxt: { color: '#fff', fontWeight: '700' },
});
