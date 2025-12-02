import React from 'react';
import { View } from 'react-native';
import { FAB } from 'react-native-paper';

export default function FabAdd({ onAddTask, onAddBill }) {
  return (
    <View style={{ position: 'absolute', right: 16, bottom: 24 }}>
      <FAB
        icon="plus"
        onPress={() => {
          // small menu experience: open sheet? for now, go to AddTask
          if (onAddTask) onAddTask();
        }}
      />
    </View>
  );
}
