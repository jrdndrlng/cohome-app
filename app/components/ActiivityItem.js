// app/components/ActivityItem.js
import React from 'react';
import { View } from 'react-native';
import { Avatar, Paragraph, Caption } from 'react-native-paper';

export default function ActivityItem({ who, action, time }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10 }}>
      <Avatar.Text size={40} label={who ? who[0] : '?'} style={{ backgroundColor: '#E6F0FF', marginRight: 12 }} />
      <View style={{ flex: 1 }}>
        <Paragraph style={{ marginBottom: 2 }}>{who} {action}</Paragraph>
        <Caption style={{ color: '#6B7280' }}>{time} ago</Caption>
      </View>
    </View>
  );
}
