import { create } from 'zustand';

export const useHouseholdStore = create((set) => ({
  householdName: 'My Household',
  members: [],

  addMember: (member) =>
    set((state) => ({
      members: [
        ...state.members,
        {
          id: Date.now().toString(),
          name: member.name || 'Unnamed',
          avatar: member.avatar || null,
          role: member.role || 'Member',
        },
      ],
    })),

  removeMember: (id) =>
    set((state) => ({
      members: state.members.filter((m) => m.id !== id),
    })),

  updateHouseholdName: (name) => set({ householdName: name }),

  clearHousehold: () => set({ members: [], householdName: 'My Household' }),
}));
