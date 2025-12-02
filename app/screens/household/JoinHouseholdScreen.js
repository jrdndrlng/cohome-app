import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert, StyleSheet } from 'react-native';
import { useHousehold } from '../../context/HouseholdContext';

export default function JoinHouseholdScreen({ navigation }) {
  const { joinHousehold } = useHousehold();
  const [code, setCode] = useState('');

  const handleJoin = async () => {
    try {
      if (!code.trim()) return Alert.alert("Enter a join code");

      await joinHousehold(code.trim());
    } catch (e) {
      Alert.alert("Couldn't join household", e.message);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Join a Home</Text>
      <Text style={styles.subtitle}>Enter the code shared with you</Text>

      <TextInput
        style={styles.input}
        placeholder="Enter household code"
        value={code}
        onChangeText={setCode}
      />

      <TouchableOpacity style={styles.button} onPress={handleJoin}>
        <Text style={styles.buttonText}>Join Home</Text>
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
