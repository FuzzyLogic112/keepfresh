export type RuntimePlatform = 'tauri' | 'capacitor' | 'web';

export interface DeliverFileOptions {
  content: string;
  filename: string;
  mimeType: string;
  shareTitle?: string;
}

export interface DeliverFileResult {
  delivered: boolean;
  method: 'native' | 'blob' | 'cancelled';
}

export type NativeFileDeliverer = (
  options: DeliverFileOptions,
) => Promise<DeliverFileResult | null>;

let nativeDeliverer: NativeFileDeliverer | null = null;

/**
 * Allows Tauri / Capacitor native shell bridges to register an OS-native save/share handler
 * without bloating the core web/PWA bundle.
 */
export function registerNativeFileDeliverer(handler: NativeFileDeliverer | null): void {
  nativeDeliverer = handler;
}

export function detectRuntimePlatform(): RuntimePlatform {
  if (typeof window === 'undefined') return 'web';
  const win = window as unknown as Record<string, unknown>;
  if ('__TAURI_INTERNALS__' in win || '__TAURI__' in win) {
    return 'tauri';
  }
  const cap = win.Capacitor as { isNativePlatform?: () => boolean } | undefined;
  if (cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform()) {
    return 'capacitor';
  }
  return 'web';
}

export function sanitizeFilename(rawName: string, requiredExt?: string): string {
  const cleaned = rawName
    .replace(/[\\/:*?"<>|\u0000-\u001F]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/-+\./g, '.')
    .replace(/^[.-]+|[.-]+$/g, '')
    .slice(0, 64);

  const base = cleaned || 'keepfresh-export';
  if (!requiredExt) return base;
  const normalizedExt = requiredExt.startsWith('.') ? requiredExt : `.${requiredExt}`;
  return base.toLowerCase().endsWith(normalizedExt.toLowerCase())
    ? base
    : `${base}${normalizedExt}`;
}

export function triggerBlobDownload(
  content: string,
  filename: string,
  mimeType: string,
): DeliverFileResult {
  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    return { delivered: false, method: 'cancelled' };
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return { delivered: true, method: 'blob' };
}

export async function deliverTextFile(
  options: DeliverFileOptions,
): Promise<DeliverFileResult> {
  const safeOptions: DeliverFileOptions = {
    ...options,
    filename: sanitizeFilename(options.filename),
  };

  if (nativeDeliverer) {
    try {
      const handled = await nativeDeliverer(safeOptions);
      if (handled) return handled;
    } catch {
      // Fall back cleanly to standard web download when native bridge is unavailable
    }
  }

  return triggerBlobDownload(safeOptions.content, safeOptions.filename, safeOptions.mimeType);
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to textarea fallback
  }

  if (typeof document === 'undefined') return false;
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
