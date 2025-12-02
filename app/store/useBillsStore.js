import { create } from 'zustand';

export const useBillsStore = create((set) => ({
  bills: [],

  addBill: (bill) =>
    set((state) => ({
      bills: [
        ...state.bills,
        {
          id: Date.now().toString(),
          name: bill.name || '',
          amount: bill.amount || 0,
          dueDate: bill.dueDate || null,
          assignedTo: bill.assignedTo || null,
          paid: false,
        },
      ],
    })),

  toggleBillPaid: (id) =>
    set((state) => ({
      bills: state.bills.map((b) =>
        b.id === id ? { ...b, paid: !b.paid } : b
      ),
    })),

  removeBill: (id) =>
    set((state) => ({
      bills: state.bills.filter((b) => b.id !== id),
    })),

  clearBills: () => set({ bills: [] }),
}));
