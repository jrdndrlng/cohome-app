// app/context/ChoresContext.js
import React, { createContext, useReducer, useContext } from 'react';

const ChoresContext = createContext();
const initial = [];

function choresReducer(state, action) {
  switch(action.type) {
    case 'ADD': return [action.payload, ...state];
    case 'TOGGLE': return state.map(c => c.id === action.payload ? { ...c, done: !c.done } : c);
    case 'DELETE': return state.filter(c => c.id !== action.payload);
    case 'SET': return action.payload;
    default: return state;
  }
}

export function ChoresProvider({ children }) {
  const [chores, dispatch] = useReducer(choresReducer, initial);

  const addChore = c => dispatch({ type: 'ADD', payload: c });
  const toggleChore = id => dispatch({ type: 'TOGGLE', payload: id });
  const deleteChore = id => dispatch({ type: 'DELETE', payload: id });
  const setChores = list => dispatch({ type: 'SET', payload: list });

  return (
    <ChoresContext.Provider value={{ chores, addChore, toggleChore, deleteChore, setChores }}>
      {children}
    </ChoresContext.Provider>
  );
}

export const useChores = () => {
  const ctx = useContext(ChoresContext);
  if (!ctx) throw new Error('useChores must be used within ChoresProvider');
  return ctx;
};

export default ChoresProvider;
