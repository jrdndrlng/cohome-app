// app/context/HouseholdMembersContext.js
import React, { createContext, useReducer, useContext } from 'react';

const HouseholdContext = createContext();

const initial = [
  { id: 'm1', name: 'Jordan', color: '#3A7AFE' },
];

function reducer(state, action) {
  switch (action.type) {
    case 'ADD':
      return [action.payload, ...state];
    case 'REMOVE':
      return state.filter(m => m.id !== action.payload);
    case 'SET':
      return action.payload;
    default:
      return state;
  }
}

export function HouseholdMembersProvider({ children }) {
  const [members, dispatch] = useReducer(reducer, initial);

  const addMember = (name) => {
    const newMember = { id: `m${Date.now()}`, name, color: pickColor() };
    dispatch({ type: 'ADD', payload: newMember });
  };
  const removeMember = (id) => dispatch({ type: 'REMOVE', payload: id });
  const setMembers = (list) => dispatch({ type: 'SET', payload: list });

  return (
    <HouseholdContext.Provider value={{ members, addMember, removeMember, setMembers }}>
      {children}
    </HouseholdContext.Provider>
  );
}

export const useHousehold = () => {
  const ctx = useContext(HouseholdContext);
  if (!ctx) throw new Error('useHousehold must be used within HouseholdMembersProvider');
  return ctx;
};

function pickColor() {
  const palette = ['#3A7AFE', '#10B981', '#F59E0B', '#EF4444', '#6366F1', '#EC4899', '#06B6D4'];
  return palette[Math.floor(Math.random() * palette.length)];
}

export default HouseholdMembersProvider;
