import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Eye, EyeOff } from 'lucide-react';
import { useSettingsStore } from '../../stores/settingsStore';
import { DEFAULT_PROVIDER } from '../../../shared/constants';

const PRESET_PROVIDERS = [
  { name: 'DeepSeek', apiUrl: 'https://api.deepseek.com/v1/chat/completions', model: 'deepseek-chat' },
  { name: 'Kimi', apiUrl: 'https://api.moonshot.cn/v1/chat/completions', model: 'moonshot-v1-8k' },
  { name: 'Qwen', apiUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions', model: 'qwen-turbo' },
];

export default function SettingsView() {
  const { settings, loadSettings, updateSettings, addProvider, updateProvider, removeProvider, setActiveProvider } = useSettingsStore();
  const [showKey, setShowKey] = useState<Record<string, boolean>>({});

  useEffect(() => { loadSettings(); }, []);

  if (!settings) {
    return <div className="flex justify-center py-8 text-xs text-[var(--text-tertiary)]">加载中...</div>;
  }

  const handleToggleKey = (id: string) => {
    setShowKey((s) => ({ ...s, [id]: !s[id] }));
  };

  const handleAddProvider = () => {
    const newProvider: AIProvider = {
      id: crypto.randomUUID(),
      name: '新 Provider',
      apiUrl: DEFAULT_PROVIDER.apiUrl,
      apiKey: '',
      model: 'gpt-4o',
      headers: {},
      extraBody: {},
    };
    addProvider(newProvider);
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto p-3 space-y-4">
      {/* AI Providers */}
      <section>
        <h3 className="text-sm font-medium text-[var(--text-primary)] mb-2">AI 模型配置</h3>
        <div className="space-y-2">
          {settings.providers.map((provider) => (
            <div
              key={provider.id}
              className={`p-3 rounded-lg border ${
                provider.id === settings.activeProviderId
                  ? 'border-[var(--accent)] bg-white dark:bg-[var(--bg-secondary)]'
                  : 'border-[var(--border-color)]'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={provider.name}
                    onChange={(e) => updateProvider(provider.id, { name: e.target.value })}
                    className="text-sm font-medium bg-transparent text-[var(--text-primary)] outline-none border-b border-transparent hover:border-[var(--border-color)] focus:border-[var(--accent)] px-1"
                  />
                  {provider.id === settings.activeProviderId && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300">
                      当前
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {provider.id !== settings.activeProviderId && (
                    <button
                      onClick={() => setActiveProvider(provider.id)}
                      className="text-[10px] text-[var(--accent)] hover:underline"
                    >
                      设为默认
                    </button>
                  )}
                  {settings.providers.length > 1 && (
                    <button
                      onClick={() => removeProvider(provider.id)}
                      className="p-0.5 text-[var(--text-tertiary)] hover:text-red-500"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <div>
                  <label className="text-[10px] text-[var(--text-tertiary)]">API 地址</label>
                  <input
                    type="text"
                    value={provider.apiUrl}
                    onChange={(e) => updateProvider(provider.id, { apiUrl: e.target.value })}
                    className="w-full text-xs px-2 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-[var(--text-tertiary)]">API Key</label>
                  <div className="flex items-center gap-1">
                    <input
                      type={showKey[provider.id] ? 'text' : 'password'}
                      value={provider.apiKey}
                      onChange={(e) => updateProvider(provider.id, { apiKey: e.target.value })}
                      className="flex-1 text-xs px-2 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                      placeholder="sk-..."
                    />
                    <button
                      onClick={() => handleToggleKey(provider.id)}
                      className="p-1 text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                    >
                      {showKey[provider.id] ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="text-[10px] text-[var(--text-tertiary)]">模型</label>
                  <input
                    type="text"
                    value={provider.model}
                    onChange={(e) => updateProvider(provider.id, { model: e.target.value })}
                    className="w-full text-xs px-2 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                    placeholder="gpt-4o"
                  />
                </div>
              </div>
            </div>
          ))}

          {/* Presets */}
          <div>
            <label className="text-[10px] text-[var(--text-tertiary)]">快速添加</label>
            <div className="flex flex-wrap gap-1.5 mt-1">
              {PRESET_PROVIDERS.map((preset) => (
                <button
                  key={preset.name}
                  onClick={() => {
                    const newProvider: AIProvider = {
                      id: crypto.randomUUID(),
                      ...preset,
                      apiKey: '',
                      headers: {},
                      extraBody: {},
                    };
                    addProvider(newProvider);
                  }}
                  className="text-xs px-2.5 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
                >
                  + {preset.name}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={handleAddProvider}
            className="w-full flex items-center justify-center gap-1 py-2 text-xs border border-dashed border-[var(--border-color)] rounded-lg text-[var(--text-tertiary)] hover:text-[var(--accent)] hover:border-[var(--accent)] transition-colors"
          >
            <Plus size={14} /> 自定义添加
          </button>
        </div>
      </section>

      {/* Theme & General */}
      <section>
        <h3 className="text-sm font-medium text-[var(--text-primary)] mb-2">通用设置</h3>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--text-secondary)]">主题</span>
            <select
              value={settings.theme}
              onChange={(e) => updateSettings({ theme: e.target.value as 'light' | 'dark' | 'system' })}
              className="text-xs px-2 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-primary)] outline-none"
            >
              <option value="system">跟随系统</option>
              <option value="light">浅色</option>
              <option value="dark">深色</option>
            </select>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--text-secondary)]">全局快捷键</span>
            <input
              type="text"
              value={settings.shortcut}
              readOnly
              className="text-xs px-2 py-1 w-24 rounded border border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] outline-none"
            />
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--text-secondary)]">语言</span>
            <select
              value={settings.language}
              onChange={(e) => updateSettings({ language: e.target.value as 'zh' | 'en' })}
              className="text-xs px-2 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-primary)] outline-none"
            >
              <option value="zh">中文</option>
              <option value="en">English</option>
            </select>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--text-secondary)]">开机自启</span>
            <button
              onClick={() => updateSettings({ autoStart: !settings.autoStart })}
              className={`relative w-8 h-4 rounded-full transition-colors ${
                settings.autoStart ? 'bg-[var(--accent)]' : 'bg-[var(--border-color)]'
              }`}
            >
              <span
                className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-transform ${
                  settings.autoStart ? 'translate-x-4' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      {/* About */}
      <section>
        <p className="text-[10px] text-[var(--text-tertiary)] text-center">HT_Assistant v1.0.0</p>
      </section>
    </div>
  );
}
