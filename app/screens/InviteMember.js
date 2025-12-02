import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function InviteMember() {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>Invite member screen coming soon!</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#F3F6FA',
    justifyContent: 'center',
    alignItems: 'center'
  },
  text: {
    fontSize: 18,
    color: '#1E3A8A',
    fontWeight: '600'
  }
});
