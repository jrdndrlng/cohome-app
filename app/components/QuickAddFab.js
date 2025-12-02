// app/components/QuickAddFab.js
import React, { useState } from 'react';
import { View } from 'react-native';
import { FAB, Menu, Provider } from 'react-native-paper';

export default function QuickAddFab({ onAddTask, onAddBill }) {
  const [visible, setVisible] = useState(false);

  return (
    <Provider>
      <View style={{ position: 'absolute', right: 16, bottom: 24 }}>
        <Menu
          visible={visible}
          onDismiss={() => setVisible(false)}
          anchor={(
            <FAB
              icon="plus"
              onPress={() => setVisible(true)}
              style={{ backgroundColor: '#1F6FEB' }}
            />
          )}
        >
          <Menu.Item onPress={() => { setVisible(false); onAddTask && onAddTask(); }} title="Add Task" />
          <Menu.Item onPress={() => { setVisible(false); onAddBill && onAddBill(); }} title="Add Bill" />
        </Menu>
      </View>
    </Provider>
  );
}
