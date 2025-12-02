// app/screens/ChoresScreen.js
import React from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
import { useChores } from '../context/ChoresContext';
import Card from '../components/Card';
import { Ionicons } from '@expo/vector-icons';

export default function ChoresScreen({ navigation }) {
  const { chores, toggleChore, deleteChore } = useChores();

  return (
    <View style={{ flex: 1, padding: 20, backgroundColor: '#F7F9FC' }}>
      <Text style={{ fontSize: 26, fontWeight: '700', marginBottom: 12 }}>Chores</Text>

      <FlatList
        data={chores}
        keyExtractor={c => c.id}
        renderItem={({ item }) => (
          <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <TouchableOpacity onPress={() => toggleChore(item.id)} style={{ marginRight: 12 }}>
                <Ionicons name={item.done ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={item.done ? '#3A7AFE' : '#9AA4B2'} />
              </TouchableOpacity>
              <View>
                <Text style={{ fontWeight: '700' }}>{item.title}</Text>
                {item.assignedTo ? <Text style={{ color: '#6B7280' }}>{item.assignedTo}</Text> : null}
              </View>
            </View>

            <TouchableOpacity onPress={() => deleteChore(item.id)}>
              <Ionicons name="trash-outline" size={20} color="#EF4444" />
            </TouchableOpacity>
          </Card>
        )}
        ListEmptyComponent={<Text style={{ color: '#6B7280', marginTop: 20 }}>No chores yet.</Text>}
        contentContainerStyle={{ paddingBottom: 120 }}
      />

      <TouchableOpacity style={{ position: 'absolute', right: 20, bottom: 28, backgroundColor: '#3A7AFE', width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' }} onPress={() => navigation.navigate('AddChore')}>
        <Ionicons name="add" color="#fff" size={26} />
      </TouchableOpacity>
    </View>
  );
}
