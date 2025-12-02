// app/screens/auth/SignupScreen.js
import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, TouchableWithoutFeedback, Keyboard, StyleSheet, Alert
} from 'react-native';
import { useAuth } from '../../context/AuthContext';

export default function SignupScreen({ navigation }) {
  const { register } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [loading, setLoading] = useState(false);

  const handleSignup = async () => {
    if (!name.trim() || !email.trim() || !password) {
      Alert.alert('Please fill all fields');
      return;
    }

    setLoading(true);
    try {
      await register(name.trim(), email.trim(), password);
      // auto-login is handled by register -> sets user in context
      // RootNavigator will react and route to household setup or main
    } catch (err) {
      Alert.alert('Signup failed', err.message || 'Please try again');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <View style={styles.container}>
          <Text style={styles.title}>Create Account</Text>
          <Text style={styles.subtitle}>Get started with Cohome</Text>

          <TextInput
            style={styles.input}
            placeholder="Full name"
            value={name}
            onChangeText={setName}
            autoCapitalize="words"
          />

          <TextInput
            style={styles.input}
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <TextInput
            style={styles.input}
            placeholder="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />

          <TouchableOpacity style={[styles.button, loading && { opacity: 0.7 }]} onPress={handleSignup} disabled={loading}>
            <Text style={styles.buttonText}>{loading ? 'Creating...' : 'Sign Up'}</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Text style={styles.link}>Already have an account? Log in</Text>
          </TouchableOpacity>
        </View>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex:1, paddingHorizontal:24, justifyContent:'center', backgroundColor:'#F8FAFF' },
  title: { fontSize:32, fontWeight:'700', color:'#1E3A8A', marginBottom:4 },
  subtitle: { fontSize:16, color:'#6B7280', marginBottom:20 },
  input: { backgroundColor:'#fff', paddingHorizontal:16, paddingVertical:14, borderRadius:10, borderWidth:1, borderColor:'#E5E7EB', marginBottom:12 },
  button: { backgroundColor:'#3B82F6', paddingVertical:14, borderRadius:10, marginTop:6, marginBottom:12 },
  buttonText: { color:'#fff', textAlign:'center', fontWeight:'600' },
  link: { color:'#2563EB', textAlign:'center', marginTop:6 },
});
