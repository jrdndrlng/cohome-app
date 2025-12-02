// app/context/AuthContext.js
import React, { createContext, useState, useEffect, useContext } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'cohome-user-v1';

const AuthContext = createContext();
export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null); // { id, name, email, householdId }
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadUser = async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) setUser(JSON.parse(raw));
      } catch (err) {
        console.error('Auth load error', err);
      } finally {
        setLoading(false);
      }
    };
    loadUser();
  }, []);

  const persistUser = async (u) => {
    try {
      if (!u) {
        await AsyncStorage.removeItem(STORAGE_KEY);
      } else {
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(u));
      }
    } catch (err) {
      console.warn('Persist user error', err);
    }
  };

  // login (existing)
  const login = async (email, password) => {
    if (!email || !password) {
      throw new Error('Please enter both email and password.');
    }
    try {
      // MOCK login: replace with real API call later
      const loggedInUser = {
        id: 'u_' + Date.now().toString(36),
        name: email.split('@')[0],
        email,
        householdId: null,
      };

      // tiny delay to stabilize navigation / keyboard
      await new Promise((r) => setTimeout(r, 150));

      setUser(loggedInUser);
      await persistUser(loggedInUser);
      return { success: true };
    } catch (err) {
      console.error('Login error', err);
      throw new Error('Login failed');
    }
  };

  // register (new)
  const register = async (name, email, password) => {
    if (!name || !email || !password) {
      throw new Error('Please fill name, email and password.');
    }

    try {
      // In production: call API -> create user -> return user object
      const newUser = {
        id: 'u_' + Date.now().toString(36),
        name,
        email,
        householdId: null,
      };

      // tiny delay for smooth navigation
      await new Promise((r) => setTimeout(r, 150));

      setUser(newUser);
      await persistUser(newUser);
      return { success: true, user: newUser };
    } catch (err) {
      console.error('Register error', err);
      throw new Error('Registration failed');
    }
  };

  const logout = async () => {
    try {
      setUser(null);
      await persistUser(null);
    } catch (err) {
      console.error('Logout error', err);
    }
  };

  // update local user (merge) + persist
  const updateUser = async (patch) => {
    const merged = { ...(user || {}), ...patch };
    setUser(merged);
    await persistUser(merged);
    return merged;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        updateUser,
        setUser, // exposed intentionally for advanced flows
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
