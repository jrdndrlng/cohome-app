// app/context/InventoryContext.js
import React, { createContext, useContext, useEffect, useState } from 'react';
import { useHousehold } from './HouseholdContext';
import {
  loadInventory,
  addItemToStorage,
  updateItemInStorage,
  deleteItemFromStorage,
} from '../services/inventoryService';

const InventoryContext = createContext();
export const useInventory = () => useContext(InventoryContext);

export const InventoryProvider = ({ children }) => {
  const { household } = useHousehold();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    setLoading(true);
    try {
      if (!household?.id) {
        setItems([]);
      } else {
        const loaded = await loadInventory(household.id);
        setItems(loaded);
      }
    } catch (e) {
      console.warn('refresh inventory error', e);
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [household?.id]);

  const addItem = async (data) => {
    if (!household?.id) throw new Error('No household');
    const newItem = {
      id: `itm_${Date.now().toString(36)}`,
      name: data.name || 'Untitled',
      ownerId: data.ownerId || null,
      ownerName: data.ownerName || null,
      category: data.category || 'Other',
      quantity: typeof data.quantity === 'number' ? data.quantity : 1,
      notes: data.notes || '',
      photo: data.photo || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      shared: !!data.shared,
    };
    const updated = await addItemToStorage(household.id, newItem);
    setItems(updated);
    return newItem;
  };

  const updateItem = async (itemId, patch) => {
    if (!household?.id) throw new Error('No household');
    const updatedArr = await updateItemInStorage(household.id, itemId, patch);
    setItems(updatedArr);
    return updatedArr;
  };

  const deleteItem = async (itemId) => {
    if (!household?.id) throw new Error('No household');
    const updatedArr = await deleteItemFromStorage(household.id, itemId);
    setItems(updatedArr);
    return updatedArr;
  };

  return (
    <InventoryContext.Provider
      value={{
        items,
        loading,
        refresh,
        addItem,
        updateItem,
        deleteItem,
      }}
    >
      {children}
    </InventoryContext.Provider>
  );
};
