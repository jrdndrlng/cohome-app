// app/components/MemberCard.js
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

export default function MemberCard({ member, onPress, onRemove, onToggle }) {
  return (
    <TouchableOpacity style={styles.card} onPress={() => onPress?.(member)}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{member.name ? member.name[0] : '?'}</Text>
      </View>

      <View style={styles.info}>
        <Text style={styles.name}>{member.name}</Text>
        <Text style={styles.role}>{member.role ?? 'Member'}</Text>
      </View>

      <View style={styles.right}>
        <TouchableOpacity onPress={() => onToggle?.(member.id)} style={styles.smallBtn}>
          <Text style={[styles.smallTxt, { color: member.active ? '#15803D' : '#B91C1C' }]}>
            {member.active ? 'Active' : 'Inactive'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => onRemove?.(member.id)} style={styles.removeBtn}>
          <Text style={styles.removeTxt}>Remove</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E6EDF8',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#3A7AFE22',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { color: '#1E40AF', fontWeight: '700', fontSize: 18 },
  info: { marginLeft: 12, flex: 1 },
  name: { fontSize: 16, fontWeight: '700' },
  role: { color: '#64748B', marginTop: 2 },
  right: { alignItems: 'flex-end' },
  smallBtn: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  smallTxt: { fontWeight: '600' },
  removeBtn: { marginTop: 8 },
  removeTxt: { color: '#EF4444', fontWeight: '700' },
});
