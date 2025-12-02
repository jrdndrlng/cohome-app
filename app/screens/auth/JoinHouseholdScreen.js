import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

export default function ChooseHouseholdScreen({ navigation }) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Your Home Setup</Text>
      <Text style={styles.subtitle}>Create a new home or join an existing one</Text>

      <TouchableOpacity
        style={styles.button}
        onPress={() => navigation.navigate("CreateHousehold")}
      >
        <Text style={styles.buttonText}>Create Household</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, styles.secondary]}
        onPress={() => navigation.navigate("JoinHousehold")}
      >
        <Text style={styles.secondaryText}>Join with Code</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex:1, justifyContent:'center', padding:24, backgroundColor:'#F8FAFF' },
  title: { fontSize:32, fontWeight:'700', color:'#1E3A8A', marginBottom:8 },
  subtitle: { fontSize:16, color:'#6B7280', marginBottom:32 },
  button: { backgroundColor:'#3B82F6', paddingVertical:16, borderRadius:12, marginBottom:20 },
  buttonText: { textAlign:'center', color:'#fff', fontSize:17, fontWeight:'600' },
  secondary: { backgroundColor:'#E0EBFF' },
  secondaryText: { textAlign:'center', color:'#1E40AF', fontSize:17, fontWeight:'600' },
});
