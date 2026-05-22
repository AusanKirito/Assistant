import { create } from 'zustand';
import type { Conversation, Message } from '../../shared/types';

interface ChatState {
  conversations: Conversation[];
  currentConversationId: string | null;
  messages: Message[];
  streamingContent: string;
  isStreaming: boolean;
  isLoading: boolean;
  sidebarOpen: boolean;

  loadConversations: () => Promise<void>;
  createConversation: (title: string, model: string) => Promise<string>;
  deleteConversation: (id: string) => Promise<void>;
  selectConversation: (id: string) => Promise<void>;
  sendMessage: (content: string, attachments?: Array<{ type: string; fileName: string; content: string }>) => Promise<void>;
  clearStreaming: () => void;
  setSidebarOpen: (open: boolean) => void;
}

export const useChatStore = create<ChatState>((set, get) => ({
  conversations: [],
  currentConversationId: null,
  messages: [],
  streamingContent: '',
  isStreaming: false,
  isLoading: false,
  sidebarOpen: true,

  loadConversations: async () => {
    const conversations = await window.electronAPI.listConversations();
    set({ conversations });
  },

  createConversation: async (title: string, model: string) => {
    const conv = await window.electronAPI.createConversation(title, model);
    set((s) => ({ conversations: [conv, ...s.conversations] }));
    return conv.id;
  },

  deleteConversation: async (id: string) => {
    await window.electronAPI.deleteConversation(id);
    set((s) => ({
      conversations: s.conversations.filter((c) => c.id !== id),
      messages: s.currentConversationId === id ? [] : s.messages,
      currentConversationId: s.currentConversationId === id ? null : s.currentConversationId,
    }));
  },

  selectConversation: async (id: string) => {
    set({ currentConversationId: id, streamingContent: '', isStreaming: false });
    const messages = await window.electronAPI.listMessages(id);
    set({ messages });
  },

  sendMessage: async (content: string, attachments?: Array<{ type: string; fileName: string; content: string }>) => {
    const { currentConversationId, messages } = get();
    if (!currentConversationId) return;

    // Build display content
    let displayContent = content;
    if (attachments && attachments.length > 0) {
      const fileNames = attachments.map(a => `[${a.fileName}]`).join(' ');
      displayContent = displayContent ? `${fileNames}\n${content}` : fileNames;
    }

    // Optimistic add user message
    const userMsg: Message = {
      id: crypto.randomUUID(),
      conversationId: currentConversationId,
      role: 'user',
      content: displayContent,
      createdAt: new Date().toISOString(),
    };
    set({ messages: [...messages, userMsg], streamingContent: '', isStreaming: true });

    const unsub = window.electronAPI.onStreamChunk((chunk: string) => {
      set((s) => ({ streamingContent: s.streamingContent + chunk }));
    });

    try {
      await window.electronAPI.sendMessage(currentConversationId, content, undefined, attachments);
      unsub();
      set({ isStreaming: false });
      const updated = await window.electronAPI.listMessages(currentConversationId);
      set({ messages: updated, streamingContent: '' });
    } catch {
      unsub();
      set({ isStreaming: false, streamingContent: '' });
    }
  },

  clearStreaming: () => set({ streamingContent: '', isStreaming: false }),
  setSidebarOpen: (open: boolean) => set({ sidebarOpen: open }),
}));
