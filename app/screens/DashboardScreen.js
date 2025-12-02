import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import TaskCard from '../components/TaskCard';
import BillCard from '../components/BillCard';
import ActivityItem from '../components/ActivityItem';
import QuickAddFab from '../components/QuickAddFab';
import { useNavigation } from '@react-navigation/native';

export default function DashboardScreen() {
  const navigation = useNavigation();

  // Temporary demo data until backend exists
  const tasks = [
    { id: '1', title: 'Take out trash', due: 'Today', assignedTo: 'You' },
    { id: '2', title: 'Dishes', due: 'Tomorrow', assignedTo: 'Alex' },
  ];

  const bills = [
    { id: '1', title: 'Electric Bill', amount: 64.20, due: 'Jan 16' },
    { id: '2', title: 'Internet', amount: 35.00, due: 'Jan 23' },
  ];

  const activity = [
    { id: '1', text: 'You completed “Sweep kitchen”' },
    { id: '2', text: 'Alex added a new bill “Water”' },
  ];

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        
        <Text style={styles.sectionTitle}>Your Tasks</Text>
        {tasks.map((task) => (
          <TaskCard key={task.id} task={task} />
        ))}

        <Text style={styles.sectionTitle}>Upcoming Bills</Text>
        {bills.map((bill) => (
          <BillCard key={bill.id} bill={bill} />
        ))}

        <Text style={styles.sectionTitle}>Recent Activity</Text>
        {activity.map((item) => (
          <ActivityItem key={item.id} activity={item} />
        ))}

      </ScrollView>

      {/* Floating Action Button */}
      <QuickAddFab
        onAddTask={() => navigation.navigate('AddTasks')}
        onAddBill={() => navigation.navigate('AddBill')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7FAFC',
  },
  scroll: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 10,
    marginTop: 20,
    color: '#1A365D',
  },
});
