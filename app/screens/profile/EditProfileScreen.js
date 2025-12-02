import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Image,
  StyleSheet,
  ScrollView
} from 'react-native';

import { useAuth } from '../../context/AuthContext';
import { useImagePicker } from '../../hooks/useImagePicker';
import { uploadProfilePhoto } from '../../utils/uploadProfilePhoto';

import { db } from '../../firebase/firebaseConfig';
import { doc, updateDoc } from 'firebase/firestore';

export default function EditProfileScreen({ navigation }) {
  const { user, setUser } = useAuth();
  const { pickFromLibrary, takePhoto } = useImagePicker();

  const [name, setName] = useState(user?.name || '');
  const [photo, setPhoto] = useState(user?.photoURL || null);
  const [saving, setSaving] = useState(false);

  const handleChoosePhoto = async () => {
    const uri = await pickFromLibrary();
    if (uri) setPhoto(uri);
  };

  const handleTakePhoto = async () => {
    const uri = await takePhoto();
    if (uri) setPhoto(uri);
  };

  const handleSave = async () => {
    try {
      setSaving(true);

      let newPhotoURL = photo;

      // Upload new photo only if it's a local file
      if (photo && photo.startsWith('file://')) {
        newPhotoURL = await uploadProfilePhoto(photo);
      }

      // Update Firestore
      const userRef = doc(db, 'users', user.id);
      await updateDoc(userRef, {
        name,
        photoURL: newPhotoURL || null,
      });

      // Update local user context
      const updated = {
        ...user,
        name,
        photoURL: newPhotoURL,
      };
      setUser(updated);

      navigation.goBack();
    } catch (err) {
      console.error('Error updating profile:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Edit Profile</Text>

      <TouchableOpacity onPress={handleChoosePhoto}>
        <Image
          source={
            photo
              ? { uri: photo }
              : require('../../../assets/default-avatar.png')
          }
          style={styles.avatar}
        />
      </TouchableOpacity>

      <View style={styles.photoButtons}>
        <TouchableOpacity style={styles.photoButton} onPress={handleChoosePhoto}>
          <Text style={styles.photoText}>Choose Photo</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.photoButton} onPress={handleTakePhoto}>
          <Text style={styles.photoText}>Take Photo</Text>
        </TouchableOpacity>
      </View>

      <TextInput
        style={styles.input}
        placeholder="Your Name"
        value={name}
        onChangeText={setName}
      />

      <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
        <Text style={styles.saveText}>
          {saving ? 'Saving...' : 'Save Changes'}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 24,
    alignItems: 'center',
    backgroundColor: '#F8FAFF'
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1E3A8A',
    marginBottom: 20,
    marginTop: 20
  },
  avatar: {
    width: 140,
    height: 140,
    borderRadius: 70,
    marginBottom: 16,
    backgroundColor: '#E5E7EB',
  },
  photoButtons: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  photoButton: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: '#3B82F6',
    borderRadius: 8,
    marginHorizontal: 6,
  },
  photoText: {
    color: '#fff',
    fontWeight: '600'
  },
  input: {
    width: '100%',
    padding: 14,
    backgroundColor: '#fff',
    borderRadius: 10,
    borderColor: '#CBD5E1',
    borderWidth: 1,
    marginBottom: 20,
    color: '#000',
    fontSize: 16,
  },
  saveButton: {
    width: '100%',
    backgroundColor: '#2563EB',
    paddingVertical: 16,
    borderRadius: 10,
    marginTop: 12,
  },
  saveText: {
    color: '#fff',
    textAlign: 'center',
    fontWeight: '700',
    fontSize: 17
  }
});
