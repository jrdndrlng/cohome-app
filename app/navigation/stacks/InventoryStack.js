// app/navigation/stacks/InventoryStack.js
import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import InventoryListScreen from '../../screens/inventory/InventoryListScreen';
import AddItemScreen from '../../screens/inventory/AddItemScreen';
import ItemDetailsScreen from '../../screens/inventory/ItemDetailsScreen';

const Stack = createNativeStackNavigator();

export default function InventoryStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: true }}>
      <Stack.Screen name="InventoryList" component={InventoryListScreen} options={{ title: 'Inventory' }} />
      <Stack.Screen name="AddItem" component={AddItemScreen} options={{ title: 'Add Item' }} />
      <Stack.Screen name="ItemDetails" component={ItemDetailsScreen} options={{ title: 'Item' }} />
    </Stack.Navigator>
  );
}
