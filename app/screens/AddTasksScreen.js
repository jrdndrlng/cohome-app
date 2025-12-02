// app/screens/AddTasksScreen.js
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  Platform,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useTasks } from '../context/TasksContext';

export default function AddTasksScreen({ navigation, route }) {
  const { addTask, updateTask } = useTasks();
  const editing = route?.params?.taskToEdit ?? null;

  const [title, setTitle] = useState(editing?.title ?? '');
  const [details, setDetails] = useState(editing?.details ?? '');
  const [dueDate, setDueDate] = useState(editing?.dueDate ? new Date(editing.dueDate) : null);
  const [showPicker, setShowPicker] = useState(false);

  useEffect(() => {
    navigation.setOptions({ title: editing ? 'Edit Task' : 'Add Task' });
  }, [editing]);

  const onSave = () => {
    if (!title.trim()) {
      Alert.alert('Title required', 'Please add a title for the task.');
      return;
    }

    const payload = {
      id: editing?.id ?? `t${Date.now()}`,
      title: title.trim(),
      details: details.trim(),
      dueDate: dueDate ? dueDate.toISOString().slice(0, 10) : null,
      completed: editing?.completed ?? false,
    };

    if (editing) updateTask(payload);
    else addTask(payload);

    navigation.goBack();
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.label}>Task Title</Text>
      <TextInput style={styles.input} placeholder="e.g. Clean kitchen" value={title} onChangeText={setTitle} />

      <Text style={styles.label}>Details (optional)</Text>
      <TextInput style={[styles.input, { height: 100 }]} placeholder="Notes, steps, etc." value={details} onChangeText={setDetails} multiline />

      <Text style={styles.label}>Due date (optional)</Text>
      <TouchableOpacity style={styles.dateBtn} onPress={() => setShowPicker(true)}>
        <Text>{dueDate ? dueDate.toLocaleDateString() : 'Select date'}</Text>
      </TouchableOpacity>

      {showPicker && (
        <DateTimePicker
          value={dueDate || new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(e, val) => {
            setShowPicker(false);
            if (val) setDueDate(val);
          }}
        />
      )}

      <TouchableOpacity style={styles.saveBtn} onPress={onSave}>
        <Text style={styles.saveBtnText}>{editing ? 'Save changes' : 'Add Task'}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, backgroundColor: '#F7F9FC', flexGrow: 1 },
  label: { marginTop: 12, color: '#6B7280', fontWeight: '600' },
  input: { backgroundColor: '#fff', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#E6EDF8', marginTop: 8 },
  dateBtn: { backgroundColor: '#fff', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#E6EDF8', marginTop: 8 },
  saveBtn: { marginTop: 24, backgroundColor: '#3A7AFE', padding: 14, borderRadius: 12, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
