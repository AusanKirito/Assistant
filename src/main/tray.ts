import { Tray, Menu, app, nativeImage } from 'electron';
import path from 'path';
import { toggleWindow } from './window';

let tray: Tray | null = null;

export function createTray(): Tray {
  const iconPath = path.join(__dirname, '../../resources/icon.png');
  let icon: nativeImage;
  try {
    icon = nativeImage.createFromPath(iconPath);
    if (icon.isEmpty()) throw new Error('Icon not found');
  } catch {
    icon = nativeImage.createEmpty();
  }
  const trayIcon = icon.resize({ width: 16, height: 16 });

  tray = new Tray(trayIcon);
  tray.setToolTip('HT_Assistant');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '显示/隐藏',
      click: () => toggleWindow(),
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('click', () => toggleWindow());

  return tray;
}
