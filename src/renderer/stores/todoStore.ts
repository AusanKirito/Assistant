import { create } from 'zustand';
import type { Todo } from '../../shared/types';

interface TodoState {
  todos: Todo[];
  isLoading: boolean;

  loadTodos: () => Promise<void>;
  addTodo: (data: Partial<Todo>) => Promise<void>;
  toggleTodo: (id: string) => Promise<void>;
  updateTodo: (id: string, data: Partial<Todo>) => Promise<void>;
  removeTodo: (id: string) => Promise<void>;
}

export const useTodoStore = create<TodoState>((set) => ({
  todos: [],
  isLoading: false,

  loadTodos: async () => {
    set({ isLoading: true });
    const todos = await window.electronAPI.listTodos();
    set({ todos, isLoading: false });
  },

  addTodo: async (data) => {
    await window.electronAPI.createTodo(data);
    const todos = await window.electronAPI.listTodos();
    set({ todos });
  },

  toggleTodo: async (id: string) => {
    const todo = await window.electronAPI.listTodos().then((t) => t.find((x) => x.id === id));
    if (todo) {
      const newStatus = todo.status === 'done' ? 'pending' : 'done';
      await window.electronAPI.updateTodo(id, { status: newStatus });
      const todos = await window.electronAPI.listTodos();
      set({ todos });
    }
  },

  updateTodo: async (id, data) => {
    await window.electronAPI.updateTodo(id, data);
    const todos = await window.electronAPI.listTodos();
    set({ todos });
  },

  removeTodo: async (id: string) => {
    await window.electronAPI.deleteTodo(id);
    set((s) => ({ todos: s.todos.filter((t) => t.id !== id) }));
  },
}));
