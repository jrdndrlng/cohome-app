// app/screens/household/HouseholdScreen.js
import React from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useHousehold } from '../../context/HouseholdContext';
import colors from '../../theme/colors';
import { useAuth } from '../../context/AuthContext';

export default function HouseholdScreen() {
  const { household, leaveHousehold } = useHousehold();
  const { user } = useAuth();

  const handleLeave = () => {
    Alert.alert('Leave household', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: () => leaveHousehold() },
    ]);
  };

  if (!household) {
    return (
      <View style={styles.page}>
        <Text style={styles.header}>No household</Text>
        <Text style={styles.sub}>Create or join a household to get started.</Text>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <Text style={styles.header}>{household.name}</Text>
      <Text style={styles.sub}>{household.members.length} members</Text>

      <FlatList
        data={household.members}
        keyExtractor={(i) => i.id}
        renderItem={({ item }) => (
          <View style={styles.memberRow}>
            <Text style={styles.memberName}>{item.name}</Text>
            <Text style={styles.memberEmail}>{item.email}</Text>
          </View>
        )}
        style={{ marginTop: 12 }}
      />

      <TouchableOpacity style={styles.leaveBtn} onPress={handleLeave}>
        <Text style={styles.leaveText}>Leave Household</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex:1, backgroundColor: colors.background, padding:20 },
  header: { fontSize:28, fontWeight:'700', color: colors.text },
  sub: { color: colors.muted, marginTop:8 },
  memberRow: { paddingVertical:12, borderBottomWidth:1, borderColor: colors.border },
  memberName: { fontWeight:'600', color: colors.text },
  memberEmail: { color: colors.muted },
  leaveBtn: { marginTop:20, backgroundColor:'#fff', borderWidth:1, borderColor: colors.danger, padding:12, borderRadius:10, alignItems:'center' },
  leaveText: { color: colors.danger, fontWeight:'700' },
});
