import { globalShortcut } from 'electron';
import { toggleWindow } from './window';

export function registerShortcuts(shortcut: string = 'Alt+Space') {
  globalShortcut.register(shortcut, () => {
    toggleWindow();
  });
}

export function unregisterAllShortcuts() {
  globalShortcut.unregisterAll();
}
