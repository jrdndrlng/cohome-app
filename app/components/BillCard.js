import React from 'react';
import { Card, Title, Paragraph } from 'react-native-paper';

export default function BillCard({ title, subtitle, onPress }) {
  return (
    <Card onPress={onPress} style={{ marginBottom: 6 }}>
      <Card.Content>
        <Title style={{ fontSize: 18 }}>{title}</Title>
        {subtitle ? <Paragraph style={{ color: '#6B7280' }}>{subtitle}</Paragraph> : null}
      </Card.Content>
    </Card>
  );
}
