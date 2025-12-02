// App.js (component tree)
import React from 'react';
import { AuthProvider } from './app/context/AuthContext';
import { HouseholdProvider } from './app/context/HouseholdContext';
import { InventoryProvider } from './app/context/InventoryContext';
import RootNavigator from './app/navigation/RootNavigator';

export default function App() {
  return (
    <AuthProvider>
      <HouseholdProvider>
        <InventoryProvider>
          <RootNavigator />
        </InventoryProvider>
      </HouseholdProvider>
    </AuthProvider>
  );
}
