// app/services/householdService.js
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY_PREFIX = 'cohome-household-';

export const loadHousehold = async (id) => {
  const raw = await AsyncStorage.getItem(KEY_PREFIX + id);
  return raw ? JSON.parse(raw) : null;
};

export const saveHousehold = async (hh) => {
  if (!hh || !hh.id) throw new Error('invalid household');
  await AsyncStorage.setItem(KEY_PREFIX + hh.id, JSON.stringify(hh));
  return hh;
};

export const createHousehold = async ({ id, name, owner }) => {
  const hh = {
    id,
    name,
    createdAt: new Date().toISOString(),
    members: [owner],
  };
  await saveHousehold(hh);
  return hh;
};
