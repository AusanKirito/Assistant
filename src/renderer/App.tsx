import React, { useEffect, useState } from 'react';
import { MessageCircle, FolderOpen, CheckSquare, Settings } from 'lucide-react';
import ChatView from './components/Chat/ChatView';
import FileManagerView from './components/FileManager/FileManagerView';
import TodoView from './components/Todo/TodoView';
import SettingsView from './components/Settings/SettingsView';
import { useSettingsStore } from './stores/settingsStore';

type Tab = 'chat' | 'files' | 'todos' | 'settings';

const tabs: { key: Tab; icon: React.ReactNode; label: string }[] = [
  { key: 'chat', icon: <MessageCircle size={20} />, label: '聊天' },
  { key: 'files', icon: <FolderOpen size={20} />, label: '文件' },
  { key: 'todos', icon: <CheckSquare size={20} />, label: '待办' },
  { key: 'settings', icon: <Settings size={20} />, label: '设置' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('chat');
  const { settings, loadSettings } = useSettingsStore();

  useEffect(() => { loadSettings(); }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (settings?.theme === 'dark' || (settings?.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings?.theme]);

  const renderContent = () => {
    switch (activeTab) {
      case 'chat': return <ChatView />;
      case 'files': return <FileManagerView />;
      case 'todos': return <TodoView />;
      case 'settings': return <SettingsView />;
    }
  };

  return (
    <div className="flex flex-col h-screen rounded-xl overflow-hidden">
      {/* Custom title bar */}
      <div className="title-bar flex items-center justify-between px-3 py-1.5 border-b border-[var(--border-color)] bg-[var(--bg-secondary)] shrink-0">
        <span className="text-xs font-medium text-[var(--text-secondary)]">HT_Assistant</span>
        <button
          onClick={() => window.electronAPI.minimizeWindow()}
          className="text-[var(--text-tertiary)] hover:text-[var(--text-primary)] text-sm leading-none px-1"
        >
          &#x2014;
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        {renderContent()}
      </div>

      {/* Tab bar */}
      <div className="flex border-t border-[var(--border-color)] bg-[var(--bg-secondary)] shrink-0">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex-1 flex flex-col items-center justify-center py-2 text-xs transition-colors ${
              activeTab === tab.key
                ? 'text-[var(--accent)]'
                : 'text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]'
            }`}
          >
            {tab.icon}
            <span className="mt-0.5">{tab.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
