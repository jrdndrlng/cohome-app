// app/services/inventoryService.js
import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFIX = 'cohome-inventory-'; // stored per household

export const loadInventory = async (householdId) => {
  if (!householdId) return [];
  const raw = await AsyncStorage.getItem(PREFIX + householdId);
  return raw ? JSON.parse(raw) : [];
};

export const saveInventory = async (householdId, items) => {
  if (!householdId) throw new Error('householdId required');
  await AsyncStorage.setItem(PREFIX + householdId, JSON.stringify(items));
  return items;
};

export const addItemToStorage = async (householdId, item) => {
  const items = await loadInventory(householdId);
  items.unshift(item);
  await saveInventory(householdId, items);
  return items;
};

export const updateItemInStorage = async (householdId, itemId, patch) => {
  const items = await loadInventory(householdId);
  const idx = items.findIndex((i) => i.id === itemId);
  if (idx === -1) throw new Error('Item not found');
  items[idx] = { ...items[idx], ...patch, updatedAt: new Date().toISOString() };
  await saveInventory(householdId, items);
  return items;
};

export const deleteItemFromStorage = async (householdId, itemId) => {
  let items = await loadInventory(householdId);
  items = items.filter((i) => i.id !== itemId);
  await saveInventory(householdId, items);
  return items;
};
