// app/context/HouseholdContext.js
import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from './AuthContext';

const HouseholdContext = createContext();
export const useHousehold = () => useContext(HouseholdContext);

export const HouseholdProvider = ({ children }) => {
  const { user, updateUser } = useAuth();

  const [household, setHousehold] = useState(null);
  const [loading, setLoading] = useState(true);

  // Load household data when user changes
  useEffect(() => {
    const load = async () => {
      setLoading(true);

      try {
        if (!user || !user.householdId) {
          setHousehold(null);
          return;
        }

        const key = `cohome-household-${user.householdId}`;
        const raw = await AsyncStorage.getItem(key);
        if (raw) setHousehold(JSON.parse(raw));
        else setHousehold(null);
      } catch (e) {
        console.error('Load household error', e);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [user?.householdId]);

  // Create Household
  const createHousehold = async (name) => {
    const householdId = `hh_${Date.now().toString(36)}`;

    const newHousehold = {
      id: householdId,
      name,
      members: [
        {
          id: user.id,
          name: user.name,
          email: user.email,
        },
      ],
      createdAt: new Date().toISOString(),
    };

    await AsyncStorage.setItem(
      `cohome-household-${householdId}`,
      JSON.stringify(newHousehold)
    );

    await updateUser({ householdId });
    setHousehold(newHousehold);
    return newHousehold;
  };

  // Join Household (invite code is householdId for now)
  const joinHousehold = async (householdId) => {
    const key = `cohome-household-${householdId}`;
    const raw = await AsyncStorage.getItem(key);

    if (!raw) throw new Error('Household not found');

    const hh = JSON.parse(raw);

    // avoid duplicates
    if (!hh.members.some((m) => m.id === user.id)) {
      hh.members.push({
        id: user.id,
        name: user.name,
        email: user.email,
      });

      await AsyncStorage.setItem(key, JSON.stringify(hh));
    }

    await updateUser({ householdId });
    setHousehold(hh);
    return hh;
  };

  const leaveHousehold = async () => {
    if (!user.householdId) return;

    const key = `cohome-household-${user.householdId}`;
    const raw = await AsyncStorage.getItem(key);

    if (raw) {
      const hh = JSON.parse(raw);
      hh.members = hh.members.filter((m) => m.id !== user.id);
      await AsyncStorage.setItem(key, JSON.stringify(hh));
    }

    await updateUser({ householdId: null });
    setHousehold(null);
  };

  return (
    <HouseholdContext.Provider
      value={{
        household,
        loading,
        createHousehold,
        joinHousehold,
        leaveHousehold,
      }}
    >
      {children}
    </HouseholdContext.Provider>
  );
};
