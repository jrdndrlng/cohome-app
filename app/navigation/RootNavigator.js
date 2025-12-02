// app/navigation/RootNavigator.js
import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { ActivityIndicator, View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { useAuth } from '../context/AuthContext';
import { useHousehold } from '../context/HouseholdContext';

// stacks
import AuthStack from './stacks/AuthStack';
import HouseholdSetupStack from './stacks/HouseholdSetupStack';
import MainTabs from './MainTabs';

const Stack = createNativeStackNavigator();

export default function RootNavigator() {
  const { user, loading: authLoading } = useAuth();
  const { loading: householdLoading } = useHousehold();

  if (authLoading || householdLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color="#3B82F6" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!user && (
          <Stack.Screen name="Auth" component={AuthStack} />
        )}

        {user && !user.householdId && (
          <Stack.Screen name="HouseholdSetup" component={HouseholdSetupStack} />
        )}

        {user && user.householdId && (
          <Stack.Screen name="MainTabs" component={MainTabs} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
