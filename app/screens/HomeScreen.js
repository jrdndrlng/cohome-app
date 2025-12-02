// app/screens/home/HomeScreen.js
import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import colors from '../../theme/colors';
import { useAuth } from '../../context/AuthContext';
import { useHousehold } from '../../context/HouseholdContext';
import { Ionicons } from '@expo/vector-icons';

export default function HomeScreen({ navigation }) {
  const { user } = useAuth();
  const { household } = useHousehold();

  return (
    <ScrollView style={styles.page} contentContainerStyle={{ paddingBottom: 40 }}>
      <Text style={styles.greet}>Welcome back,</Text>
      <Text style={styles.name}>{user?.name || 'Friend'}</Text>

      <Text style={styles.section}>Quick actions</Text>
      <View style={styles.row}>
        <TouchableOpacity style={styles.quick} onPress={() => navigation.navigate('Tasks')}>
          <Ionicons name="checkbox-outline" size={26} color={colors.primary} />
          <Text style={styles.qText}>Tasks</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.quick} onPress={() => navigation.navigate('Bills')}>
          <Ionicons name="card-outline" size={26} color={colors.primary} />
          <Text style={styles.qText}>Bills</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.quick} onPress={() => navigation.navigate('Household')}>
          <Ionicons name="people-outline" size={26} color={colors.primary} />
          <Text style={styles.qText}>Household</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.section}>Household</Text>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{household ? household.name : 'No household linked'}</Text>
        <Text style={styles.cardSub}>{household ? `${household.members.length} members` : 'Create or join a household to get started'}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 20, paddingTop: 44 },
  greet: { color: colors.muted },
  name: { fontSize: 26, fontWeight: '700', color: colors.text, marginBottom: 18 },
  section: { fontSize: 16, fontWeight: '600', color: colors.text, marginTop: 8, marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  quick: { width: '30%', backgroundColor: colors.card, borderRadius: 12, paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  qText: { marginTop: 8, fontWeight: '600', color: colors.text },
  card: { backgroundColor: colors.card, borderRadius: 12, padding: 16, borderWidth: 1, borderColor: colors.border },
  cardTitle: { fontSize: 18, fontWeight: '700', color: colors.primaryDark },
  cardSub: { color: colors.muted, marginTop: 6 },
});
