import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';

export default function ChooseHouseholdScreen() {
  const navigation = useNavigation();

  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#F8FAFF' }}>
      <Text style={{ fontSize: 28, fontWeight: '700', textAlign: 'center', marginBottom: 40, color: '#0A2A66' }}>
        Welcome to Cohome
      </Text>

      <TouchableOpacity
        onPress={() => navigation.navigate('CreateHousehold')}
        style={{
          backgroundColor: '#1E4DB7',
          padding: 18,
          borderRadius: 14,
          marginBottom: 16
        }}
      >
        <Text style={{ color: '#fff', textAlign: 'center', fontSize: 18, fontWeight: '600' }}>
          Create a Household
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => navigation.navigate('JoinHousehold')}
        style={{
          backgroundColor: '#E6EEFF',
          padding: 18,
          borderRadius: 14
        }}
      >
        <Text style={{ color: '#1E4DB7', textAlign: 'center', fontSize: 18, fontWeight: '600' }}>
          Join with a Code
        </Text>
      </TouchableOpacity>
    </View>
  );
}
