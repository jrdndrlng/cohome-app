import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useHousehold } from '../../context/HouseholdContext';

export default function CreateHouseholdScreen({ navigation }) {
  const { createHousehold } = useHousehold();
  const [name, setName] = useState('');

  const handleCreate = async () => {
    if (!name.trim()) {
      Alert.alert("Enter a household name");
      return;
    }

    await createHousehold(name.trim());
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Create Household</Text>
      <Text style={styles.subtitle}>Give your home a name</Text>

      <TextInput
        style={styles.input}
        placeholder="e.g. Maple Street House"
        value={name}
        onChangeText={setName}
      />

      <TouchableOpacity style={styles.button} onPress={handleCreate}>
        <Text style={styles.buttonText}>Create</Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={() => navigation.goBack()}>
        <Text style={styles.link}>Back</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container:{ flex:1, padding:24, justifyContent:'center', backgroundColor:'#F8FAFF' },
  title:{ fontSize:32, fontWeight:'700', color:'#1E3A8A', marginBottom:4 },
  subtitle:{ fontSize:16, color:'#6B7280', marginBottom:20 },
  input:{ backgroundColor:'#fff', borderRadius:12, borderWidth:1, borderColor:'#E5E7EB', padding:14, marginBottom:18 },
  button:{ backgroundColor:'#3B82F6', borderRadius:12, paddingVertical:16, marginBottom:20 },
  buttonText:{ color:'#fff', textAlign:'center', fontSize:17, fontWeight:'600' },
  link:{ color:'#2563EB', textAlign:'center', fontSize:15 },
});
