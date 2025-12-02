// app/navigation/MainTabs.js
import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';

import HomeScreen from '../screens/home/HomeScreen';
import TasksScreen from '../screens/TasksScreen';
import BillsScreen from '../screens/BillsScreen';
import HouseholdScreen from '../screens/household/HouseholdScreen';
import SettingsScreen from '../screens/SettingsScreen';

const Tab = createBottomTabNavigator();

export default function MainTabs() {
  return (
    <Tab.Navigator screenOptions={({route}) => ({
      headerShown: false,
      tabBarActiveTintColor: '#3A7AFE',
      tabBarInactiveTintColor: '#9CA3AF',
      tabBarStyle: { height: 62, paddingBottom: 8, paddingTop: 4 },
      tabBarIcon: ({ color, size }) => {
        let iconName = 'ellipse-outline';
        if (route.name === 'Home') iconName = 'home-outline';
        if (route.name === 'Tasks') iconName = 'checkbox-outline';
        if (route.name === 'Bills') iconName = 'card-outline';
        if (route.name === 'Household') iconName = 'people-outline';
        if (route.name === 'Settings') iconName = 'settings-outline';
        return <Ionicons name={iconName} size={22} color={color} />;
      }
    })}>
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Tasks" component={TasksScreen} />
      <Tab.Screen name="Bills" component={BillsScreen} />
      <Tab.Screen name="Household" component={HouseholdScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}
