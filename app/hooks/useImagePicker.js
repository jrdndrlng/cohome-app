import * as ImagePicker from "expo-image-picker";
import { Alert } from "react-native";

export const useImagePicker = () => {
  const requestPermission = async () => {
    const { status } =
      await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (status !== "granted") {
      Alert.alert("Permission Required", "We need access to your photos.");
      return false;
    }

    return true;
  };

  const pickFromLibrary = async () => {
    const ok = await requestPermission();
    if (!ok) return null;

    const result = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      quality: 0.9,
    });

    if (result.canceled) return null;

    return result.assets[0].uri;
  };

  const takePhoto = async () => {
    const { status } =
      await ImagePicker.requestCameraPermissionsAsync();

    if (status !== "granted") {
      Alert.alert("Permission Required", "Camera access is required.");
      return null;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      quality: 0.9,
    });

    if (result.canceled) return null;

    return result.assets[0].uri;
  };

  return { pickFromLibrary, takePhoto };
};
