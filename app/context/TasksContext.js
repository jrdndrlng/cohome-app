// app/context/TasksContext.js
import React, { createContext, useReducer, useEffect, useContext } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const TasksContext = createContext();

const STORAGE_KEY = 'cohome_tasks_v1';

const initialState = [];

function tasksReducer(state, action) {
  switch (action.type) {
    case 'SET':
      return action.payload;
    case 'ADD':
      return [action.payload, ...state];
    case 'UPDATE':
      return state.map(t => (t.id === action.payload.id ? { ...t, ...action.payload } : t));
    case 'TOGGLE':
      return state.map(t => (t.id === action.payload ? { ...t, completed: !t.completed } : t));
    case 'DELETE':
      return state.filter(t => t.id !== action.payload);
    default:
      return state;
  }
}

export function TasksProvider({ children }) {
  const [tasks, dispatch] = useReducer(tasksReducer, initialState);

  // Load tasks from storage on mount
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) dispatch({ type: 'SET', payload: JSON.parse(raw) });
      } catch (e) {
        console.warn('Failed loading tasks', e);
      }
    })();
  }, []);

  // Persist tasks on change
  useEffect(() => {
    (async () => {
      try {
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
      } catch (e) {
        console.warn('Failed saving tasks', e);
      }
    })();
  }, [tasks]);

  const addTask = (task) => {
    dispatch({ type: 'ADD', payload: task });
  };

  const updateTask = (task) => {
    dispatch({ type: 'UPDATE', payload: task });
  };

  const toggleTask = (id) => {
    dispatch({ type: 'TOGGLE', payload: id });
  };

  const deleteTask = (id) => {
    dispatch({ type: 'DELETE', payload: id });
  };

  const setTasks = (list) => dispatch({ type: 'SET', payload: list });

  return (
    <TasksContext.Provider value={{ tasks, addTask, updateTask, toggleTask, deleteTask, setTasks }}>
      {children}
    </TasksContext.Provider>
  );
}

// Hook for usage
export const useTasks = () => {
  const ctx = useContext(TasksContext);
  if (!ctx) throw new Error('useTasks must be used within TasksProvider');
  return ctx;
};

export default TasksProvider;
