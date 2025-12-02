import { create } from 'zustand';
import uuid from 'react-native-uuid';

export const useTasksStore = create((set) => ({
  tasks: [],

  addTask: (title, notes) =>
    set((state) => ({
      tasks: [
        ...state.tasks,
        {
          id: uuid.v4(),
          title,
          notes,
          createdAt: Date.now(),
          completed: false,
        },
      ],
    })),

  toggleTask: (id) =>
    set((state) => ({
      tasks: state.tasks.map((t) =>
        t.id === id ? { ...t, completed: !t.completed } : t
      ),
    })),
}));
