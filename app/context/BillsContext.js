import React, { createContext, useState } from 'react';

export const BillsContext = createContext();

export function BillsProvider({ children }) {
  const [bills, setBills] = useState([
    {
      id: '1',
      title: 'Electric Bill',
      amount: 120,
      dueDate: '2025-01-15',
      paid: false,
    },
    {
      id: '2',
      title: 'Internet',
      amount: 65,
      dueDate: '2025-01-10',
      paid: true,
    },
  ]);

  const addBill = (title, amount, dueDate) => {
    const newBill = {
      id: Date.now().toString(),
      title,
      amount: parseFloat(amount),
      dueDate,
      paid: false,
    };
    setBills((prev) => [...prev, newBill]);
  };

  const togglePaid = (id) => {
    setBills((prev) =>
      prev.map((bill) =>
        bill.id === id ? { ...bill, paid: !bill.paid } : bill
      )
    );
  };

  return (
    <BillsContext.Provider value={{ bills, addBill, togglePaid }}>
      {children}
    </BillsContext.Provider>
  );
}
