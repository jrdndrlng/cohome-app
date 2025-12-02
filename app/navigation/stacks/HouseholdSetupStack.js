// app/navigation/stacks/HouseholdSetupStack.js
import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import ChooseHouseholdScreen from '../../screens/household/ChooseHouseholdScreen';
import CreateHouseholdScreen from '../../screens/household/CreateHouseholdScreen';
import JoinHouseholdScreen from '../../screens/household/JoinHouseholdScreen';

const Stack = createNativeStackNavigator();

export default function HouseholdSetupStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="ChooseHousehold" component={ChooseHouseholdScreen} />
      <Stack.Screen name="CreateHousehold" component={CreateHouseholdScreen} />
      <Stack.Screen name="JoinHousehold" component={JoinHouseholdScreen} />
    </Stack.Navigator>
  );
}
