import React, { useState, useContext } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { BillsContext } from '../context/BillsContext';

export default function AddBillScreen({ navigation }) {
  const { addBill } = useContext(BillsContext);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(new Date());
  const [showPicker, setShowPicker] = useState(false);

  const submit = () => {
    if (!title || !amount) {
      alert('Please fill out all fields.');
      return;
    }

    addBill(title, amount, dueDate.toISOString().split('T')[0]);
    navigation.goBack();
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Bill Name</Text>
      <TextInput
        style={styles.input}
        placeholder="Electric Bill"
        value={title}
        onChangeText={setTitle}
      />

      <Text style={styles.label}>Amount</Text>
      <TextInput
        style={styles.input}
        placeholder="120.00"
        value={amount}
        onChangeText={setAmount}
        keyboardType="numeric"
      />

      <Text style={styles.label}>Due Date</Text>

      <TouchableOpacity
        onPress={() => setShowPicker(true)}
        style={styles.dateButton}
      >
        <Text style={styles.dateText}>
          {dueDate.toISOString().split('T')[0]}
        </Text>
      </TouchableOpacity>

      {showPicker && (
        <DateTimePicker
          value={dueDate}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(event, selectedDate) => {
            setShowPicker(false);
            if (selectedDate) setDueDate(selectedDate);
          }}
        />
      )}

      <TouchableOpacity style={styles.submitButton} onPress={submit}>
        <Text style={styles.submitButtonText}>Add Bill</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    backgroundColor: '#F7F9FC',
    flex: 1,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    marginTop: 16,
  },
  input: {
    backgroundColor: '#FFF',
    padding: 14,
    borderRadius: 10,
    borderColor: '#E5E7EB',
    borderWidth: 1,
    marginTop: 6,
  },
  dateButton: {
    padding: 14,
    backgroundColor: '#FFF',
    borderRadius: 10,
    borderColor: '#E5E7EB',
    borderWidth: 1,
    marginTop: 6,
  },
  dateText: {
    color: '#1F2937',
  },
  submitButton: {
    marginTop: 30,
    backgroundColor: '#3A7AFE',
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
  },
  submitButtonText: {
    color: 'white',
    fontWeight: '700',
    fontSize: 18,
  },
});
