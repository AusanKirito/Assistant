import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('ballAPI', {
  onReady: () => {
    let dragging = false;
    let startX = 0, startY = 0;
    let accumDX = 0, accumDY = 0;
    let moved = false;
    let rafId: number | null = null;

    let clicks = 0;
    let clickTimer: ReturnType<typeof setTimeout> | null = null;

    // ── Drag: batched via requestAnimationFrame ──
    function flushMove() {
      if (dragging && (accumDX !== 0 || accumDY !== 0)) {
        ipcRenderer.send('ball:move', accumDX, accumDY);
        accumDX = 0;
        accumDY = 0;
      }
      rafId = requestAnimationFrame(flushMove);
    }

    function stopDrag() {
      if (!dragging) return;
      dragging = false;
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      // Flush final delta
      if (accumDX !== 0 || accumDY !== 0) {
        ipcRenderer.send('ball:move', accumDX, accumDY);
        accumDX = 0;
        accumDY = 0;
      }
    }

    document.body.addEventListener('mousedown', (e) => {
      dragging = true;
      startX = e.screenX;
      startY = e.screenY;
      accumDX = 0;
      accumDY = 0;
      moved = false;
      if (!rafId) rafId = requestAnimationFrame(flushMove);
    });

    // Listen on window to catch fast moves that leave the 56px area
    window.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      const dx = e.screenX - startX;
      const dy = e.screenY - startY;
      if (dx !== 0 || dy !== 0) {
        moved = true;
        accumDX += dx;
        accumDY += dy;
        startX = e.screenX;
        startY = e.screenY;
      }
    });

    // Multiple listeners to guarantee mouseup is caught
    window.addEventListener('mouseup', onMouseUp);
    document.addEventListener('mouseup', onMouseUp);
    document.body.addEventListener('mouseleave', () => { if (dragging) stopDrag(); });

    function onMouseUp() {
      const wasMoved = moved;
      stopDrag();

      // ── Double-click detection (only if no drag) ──
      if (!wasMoved) {
        clicks++;
        if (clicks === 1) {
          clickTimer = setTimeout(() => { clicks = 0; clickTimer = null; }, 350);
        } else if (clicks === 2) {
          if (clickTimer) { clearTimeout(clickTimer); clickTimer = null; }
          clicks = 0;
          ipcRenderer.send('ball:click');
        }
      } else {
        clicks = 0;
        if (clickTimer) { clearTimeout(clickTimer); clickTimer = null; }
      }
    }
  },
});
