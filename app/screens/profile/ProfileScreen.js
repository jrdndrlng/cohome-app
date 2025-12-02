// app/screens/profile/ProfileScreen.js
import React, { useState } from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, TextInput, Alert, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../../context/AuthContext';
import colors from '../../theme/colors';

export default function ProfileScreen() {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [loading, setLoading] = useState(false);
  const [avatarUri, setAvatarUri] = useState(user?.avatar || null);

  const pickImage = async () => {
    try {
      // Ensure permissions (expo-image-picker)
      if (Platform.OS !== 'web') {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission required', 'Permission to access photos is required to choose an avatar.');
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.7,
        allowsEditing: true,
        aspect: [1, 1],
      });

      if (!result.cancelled) {
        setAvatarUri(result.uri);
        // Persist to user profile (local)
        updateUser({ avatar: result.uri });
      }
    } catch (e) {
      console.warn('Image pick error', e);
      Alert.alert('Error', 'Could not pick image.');
    }
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      await updateUser({ name: name.trim() });
      Alert.alert('Saved', 'Profile updated');
    } catch (e) {
      console.warn(e);
      Alert.alert('Error', 'Could not update profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.page}>
      <Text style={styles.header}>Your Profile</Text>

      <View style={styles.avatarRow}>
        <Image
          source={avatarUri ? { uri: avatarUri } : require('../../assets/avatar-placeholder.png')}
          style={styles.avatar}
        />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <TouchableOpacity style={styles.avatarBtn} onPress={pickImage}>
            <Text style={styles.avatarBtnText}>Change Photo</Text>
          </TouchableOpacity>
        </View>
      </View>

      <Text style={styles.label}>Full name</Text>
      <TextInput style={styles.input} value={name} onChangeText={setName} />

      <Text style={styles.label}>Email</Text>
      <TextInput style={[styles.input, { backgroundColor: '#F3F4F6' }]} value={user?.email || ''} editable={false} />

      <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={loading}>
        <Text style={styles.saveText}>{loading ? 'Saving...' : 'Save'}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.background,
    padding: 20,
  },
  header: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 20,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
  },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 20,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatarBtn: {
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.border,
    alignSelf: 'flex-start',
  },
  avatarBtnText: {
    color: colors.primaryDark,
    fontWeight: '600',
  },
  label: {
    marginTop: 12,
    color: colors.muted,
    marginBottom: 6,
  },
  input: {
    backgroundColor: colors.card,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.border,
    fontSize: 16,
  },
  saveBtn: {
    marginTop: 22,
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveText: {
    color: '#fff',
    fontWeight: '700',
  },
});
