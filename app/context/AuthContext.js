import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import api from "../client/api";

const AuthContext = createContext(null);

const USER_STORAGE_KEY = "cohome-user-v1";
const TOKEN_STORAGE_KEY = "token";

export function AuthProvider({ children }) {
  const [user, setUserState] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const [storedUser, token] = await Promise.all([
          AsyncStorage.getItem(USER_STORAGE_KEY),
          AsyncStorage.getItem(TOKEN_STORAGE_KEY),
        ]);

        if (!active) return;

        if (storedUser && token) {
          setUserState(JSON.parse(storedUser));
        } else {
          await Promise.all([
            AsyncStorage.removeItem(USER_STORAGE_KEY),
            AsyncStorage.removeItem(TOKEN_STORAGE_KEY),
          ]);
        }
      } catch (error) {
        console.error("Could not restore Cohome session:", error);
        if (active) setUserState(null);
      } finally {
        if (active) setLoading(false);
      }
    }

    restoreSession();

    return () => {
      active = false;
    };
  }, []);

  const persistUser = useCallback(async (nextUser) => {
    setUserState(nextUser);

    if (nextUser) {
      await AsyncStorage.setItem(
        USER_STORAGE_KEY,
        JSON.stringify(nextUser)
      );
    } else {
      await AsyncStorage.removeItem(USER_STORAGE_KEY);
    }
  }, []);

  const login = useCallback(
    async (email, password) => {
      const normalizedEmail = String(email || "").trim().toLowerCase();

      if (!normalizedEmail || !password) {
        throw new Error("Enter your email address and password.");
      }

      const result = await api.post("/auth/login", {
        email: normalizedEmail,
        password,
      });

      if (!result?.token || !result?.user) {
        throw new Error("The server returned an incomplete login response.");
      }

      // Save the token before publishing the signed-in user.
      await AsyncStorage.setItem(TOKEN_STORAGE_KEY, result.token);

      const nextUser = {
        ...result.user,
        id: String(result.user.id || result.user._id || ""),
        householdId: result.user.householdId
          ? String(result.user.householdId)
          : null,
      };

      await persistUser(nextUser);
      return nextUser;
    },
    [persistUser]
  );

  const register = useCallback(
    async (name, email, password) => {
      const cleanName = String(name || "").trim();
      const normalizedEmail = String(email || "").trim().toLowerCase();

      if (!cleanName || !normalizedEmail || !password) {
        throw new Error("Enter your name, email address, and password.");
      }

      if (String(password).length < 8) {
        throw new Error("Use a password with at least 8 characters.");
      }

      await api.post("/auth/register", {
        name: cleanName,
        email: normalizedEmail,
        password,
      });

      // Registration creates the account; login creates the session.
      return login(normalizedEmail, password);
    },
    [login]
  );

  const logout = useCallback(async () => {
    await Promise.all([
      AsyncStorage.removeItem(TOKEN_STORAGE_KEY),
      AsyncStorage.removeItem(USER_STORAGE_KEY),
    ]);
    setUserState(null);
  }, []);

  const updateUser = useCallback(
    async (updates) => {
      if (!user) return null;

      const nextUser = {
        ...user,
        ...updates,
        householdId:
          updates?.householdId !== undefined
            ? updates.householdId
              ? String(updates.householdId)
              : null
            : user.householdId,
      };

      await persistUser(nextUser);
      return nextUser;
    },
    [persistUser, user]
  );

  const setUser = useCallback(
    async (nextValue) => {
      const nextUser =
        typeof nextValue === "function" ? nextValue(user) : nextValue;

      await persistUser(nextUser);
    },
    [persistUser, user]
  );

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      register,
      logout,
      updateUser,
      setUser,
    }),
    [user, loading, login, register, logout, updateUser, setUser]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }

  return context;
}
