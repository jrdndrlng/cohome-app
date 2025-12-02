// app/screens/AddChoreScreen.js
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { useChores } from '../context/ChoresContext';
import { useHousehold } from '../context/HouseholdMembersContext';

export default function AddChoreScreen({ navigation }) {
  const { addChore } = useChores();
  const { members } = useHousehold();

  const [title, setTitle] = useState('');
  const [assignedTo, setAssignedTo] = useState('');

  const save = () => {
    if (!title.trim()) return;
    addChore({ id: `c${Date.now()}`, title: title.trim(), assignedTo: assignedTo || null, done: false });
    navigation.goBack();
  };

  return (
    <View style={{ flex:1, padding:20, backgroundColor:'#F7F9FC' }}>
      <Text style={{ fontSize:24, fontWeight:'700' }}>Add Chore</Text>

      <Text style={{ marginTop:12, color:'#6B7280' }}>Chore</Text>
      <TextInput style={styles.input} value={title} onChangeText={setTitle} placeholder="e.g. Take out trash" />

      <Text style={{ marginTop:12, color:'#6B7280' }}>Assign to (optional)</Text>
      <TextInput style={styles.input} value={assignedTo} onChangeText={setAssignedTo} placeholder={members.length ? 'e.g. Jordan' : 'No members yet'} />

      <TouchableOpacity style={styles.saveBtn} onPress={save}>
        <Text style={{ color:'#fff', fontWeight:'700' }}>Save</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  input:{ backgroundColor:'#fff', padding:12, borderRadius:10, borderWidth:1, borderColor:'#E6EDF8' },
  saveBtn:{ marginTop:18, backgroundColor:'#3A7AFE', padding:14, borderRadius:12, alignItems:'center' }
});
