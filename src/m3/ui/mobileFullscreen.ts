type OrientationWithLock = ScreenOrientation & {
  lock?: (orientation: string) => Promise<void>;
  unlock?: () => void;
};

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

export function isCoarseTouchDevice(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(pointer: coarse)').matches;
}

export function canRequestFullscreen(): boolean {
  if (typeof document === 'undefined') return false;
  const el = document.documentElement as FullscreenElement | null;
  if (!el) return false;
  if (document.fullscreenEnabled === false) return false;
  return typeof el.requestFullscreen === 'function' || typeof el.webkitRequestFullscreen === 'function';
}

export function isDocumentFullscreen(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDocument;
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

/**
 * 在用户点击手势内尝试进入全屏并锁定横屏（Android 主流浏览器生效；iOS 等不支持环境静默降级）。
 */
export async function enterLandscapeFullscreen(
  target?: HTMLElement | null,
): Promise<{ fullscreen: boolean; locked: boolean }> {
  let fullscreen = isDocumentFullscreen();
  let locked = false;

  const el = (target ?? (typeof document !== 'undefined' ? document.documentElement : null)) as FullscreenElement | null;
  if (!fullscreen && el) {
    try {
      if (typeof el.requestFullscreen === 'function') {
        await el.requestFullscreen();
        fullscreen = true;
      } else if (typeof el.webkitRequestFullscreen === 'function') {
        await el.webkitRequestFullscreen();
        fullscreen = true;
      }
    } catch {
      fullscreen = isDocumentFullscreen();
    }
  }

  const orientation = (typeof screen !== 'undefined' ? screen.orientation : undefined) as OrientationWithLock | undefined;
  if (orientation && typeof orientation.lock === 'function') {
    try {
      await orientation.lock('landscape');
      locked = true;
    } catch {
      locked = false;
    }
  }

  return { fullscreen, locked };
}

/**
 * 退出全屏并解除横屏锁定（离开 M3 页面返回总菜单时调用，避免总菜单卡在横屏）。
 */
export async function exitLandscapeFullscreen(): Promise<void> {
  const orientation = (typeof screen !== 'undefined' ? screen.orientation : undefined) as OrientationWithLock | undefined;
  if (orientation && typeof orientation.unlock === 'function') {
    try {
      orientation.unlock();
    } catch {
      // 部分浏览器未锁定或不支持 unlock 时静默忽略
    }
  }

  if (typeof document === 'undefined') return;
  const doc = document as FullscreenDocument;
  try {
    if (doc.fullscreenElement && typeof doc.exitFullscreen === 'function') {
      await doc.exitFullscreen();
    } else if (doc.webkitFullscreenElement && typeof doc.webkitExitFullscreen === 'function') {
      await doc.webkitExitFullscreen();
    }
  } catch {
    // 静默忽略退出全屏失败
  }
}
