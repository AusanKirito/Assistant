import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Circle, CheckCircle2, Calendar, Tag, ChevronDown } from 'lucide-react';
import { useTodoStore } from '../../stores/todoStore';

export default function TodoView() {
  const { todos, isLoading, loadTodos, addTodo, toggleTodo, updateTodo, removeTodo } = useTodoStore();
  const [newTitle, setNewTitle] = useState('');
  const [filter, setFilter] = useState<'all' | 'pending' | 'done'>('all');
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => { loadTodos(); }, []);

  // Listen for AI-created todos
  useEffect(() => {
    const cleanup = window.electronAPI.onAITodoCreated(() => {
      loadTodos();
    });
    return cleanup;
  }, [loadTodos]);

  const handleAdd = async () => {
    if (!newTitle.trim()) return;
    await addTodo({ title: newTitle.trim(), priority: 2 });
    setNewTitle('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleAdd();
  };

  const filteredTodos = todos.filter((t) => {
    if (filter === 'pending') return t.status === 'pending';
    if (filter === 'done') return t.status === 'done';
    return t.status !== 'archived';
  });

  const priorityLabels: Record<number, { label: string; color: string }> = {
    1: { label: '高', color: 'text-red-500 bg-red-50 dark:bg-red-950' },
    2: { label: '中', color: 'text-yellow-500 bg-yellow-50 dark:bg-yellow-950' },
    3: { label: '低', color: 'text-green-500 bg-green-50 dark:bg-green-950' },
  };

  return (
    <div className="flex flex-col h-full">
      {/* Filter tabs */}
      <div className="flex border-b border-[var(--border-color)] px-2">
        {(['all', 'pending', 'done'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-2 text-xs transition-colors border-b-2 ${
              filter === f
                ? 'border-[var(--accent)] text-[var(--accent)]'
                : 'border-transparent text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]'
            }`}
          >
            {f === 'all' ? '全部' : f === 'pending' ? '进行中' : '已完成'}
          </button>
        ))}
      </div>

      {/* Todo list */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="flex justify-center py-8 text-xs text-[var(--text-tertiary)]">加载中...</div>
        ) : filteredTodos.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-[var(--text-tertiary)]">
            <CheckCircle2 size={28} className="mb-2 opacity-50" />
            <p className="text-xs">暂无待办事项</p>
          </div>
        ) : (
          <div className="py-1">
            {filteredTodos.map((todo) => (
              <div
                key={todo.id}
                className={`flex items-start gap-2 px-3 py-2.5 hover:bg-[var(--bg-secondary)] group ${
                  todo.status === 'done' ? 'opacity-50' : ''
                }`}
              >
                <button onClick={() => toggleTodo(todo.id)} className="mt-0.5 shrink-0">
                  {todo.status === 'done' ? (
                    <CheckCircle2 size={18} className="text-green-500" />
                  ) : (
                    <Circle size={18} className="text-[var(--text-tertiary)]" />
                  )}
                </button>
                <div className="flex-1 min-w-0">
                  <p
                    className={`text-sm cursor-pointer ${
                      todo.status === 'done' ? 'line-through text-[var(--text-tertiary)]' : 'text-[var(--text-primary)]'
                    }`}
                    onClick={() => setEditingId(editingId === todo.id ? null : todo.id)}
                  >
                    {todo.title}
                  </p>
                  {editingId === todo.id && (
                    <div className="mt-1 space-y-1">
                      <textarea
                        defaultValue={todo.description}
                        placeholder="添加描述..."
                        className="w-full text-xs p-1.5 rounded border border-[var(--border-color)] bg-[var(--bg-primary)] outline-none resize-none"
                        rows={2}
                      />
                      <div className="flex items-center gap-2">
                        <input
                          type="date"
                          defaultValue={todo.dueDate?.split('T')[0] || ''}
                          className="text-xs p-1 rounded border border-[var(--border-color)] bg-[var(--bg-primary)] outline-none"
                          onChange={(e) => updateTodo(todo.id, { dueDate: e.target.value + 'T00:00:00.000Z' })}
                        />
                        <select
                          defaultValue={todo.priority}
                          onChange={(e) => updateTodo(todo.id, { priority: Number(e.target.value) as 1 | 2 | 3 })}
                          className="text-xs p-1 rounded border border-[var(--border-color)] bg-[var(--bg-primary)] outline-none"
                        >
                          <option value={1}>高优先级</option>
                          <option value={2}>中优先级</option>
                          <option value={3}>低优先级</option>
                        </select>
                      </div>
                    </div>
                  )}
                  <div className="flex items-center gap-2 mt-0.5">
                    {todo.dueDate && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] text-[var(--text-tertiary)]">
                        <Calendar size={10} />
                        {new Date(todo.dueDate).toLocaleDateString('zh-CN')}
                      </span>
                    )}
                    <span className={`text-[10px] px-1.5 py-0.5 rounded ${priorityLabels[todo.priority].color}`}>
                      {priorityLabels[todo.priority].label}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => removeTodo(todo.id)}
                  className="p-0.5 text-[var(--text-tertiary)] hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all shrink-0 mt-0.5"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add todo input */}
      <div className="p-2 border-t border-[var(--border-color)]">
        <div className="flex items-center gap-1 bg-[var(--bg-tertiary)] rounded-lg px-2 py-1">
          <Plus size={14} className="text-[var(--text-tertiary)]" />
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="添加待办... (Enter 创建)"
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] outline-none py-1 placeholder:text-[var(--text-tertiary)]"
          />
        </div>
      </div>
    </div>
  );
}
