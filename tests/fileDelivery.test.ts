import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  deliverTextFile,
  detectRuntimePlatform,
  registerNativeFileDeliverer,
  sanitizeFilename,
} from '../src/utils/fileDelivery';

describe('fileDelivery cross-platform export layer', () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');

  afterEach(() => {
    registerNativeFileDeliverer(null);
    if (originalWindow) {
      Object.defineProperty(globalThis, 'window', originalWindow);
    } else {
      delete (globalThis as Record<string, unknown>).window;
    }
  });

  it('sanitizes filenames across Windows, macOS, and Android path restrictions', () => {
    expect(sanitizeFilename('keepfresh: AI/会员*测试?.ics', '.ics')).toBe(
      'keepfresh-AI-会员-测试.ics',
    );
    expect(sanitizeFilename('...   ///   ...', '.json')).toBe('keepfresh-export.json');
    expect(sanitizeFilename('backup-2026-12-21', 'json')).toBe('backup-2026-12-21.json');
    expect(sanitizeFilename('reminder.ICS', '.ics')).toBe('reminder.ICS');
  });

  it('detects web, Tauri desktop, and Capacitor native runtimes accurately', () => {
    expect(detectRuntimePlatform()).toBe('web');

    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { __TAURI_INTERNALS__: {} },
    });
    expect(detectRuntimePlatform()).toBe('tauri');

    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { Capacitor: { isNativePlatform: () => true } },
    });
    expect(detectRuntimePlatform()).toBe('capacitor');
  });

  it('delegates to native file deliverer and respects user cancellation', async () => {
    const mockNative = vi.fn().mockResolvedValue({ delivered: true, method: 'native' as const });
    registerNativeFileDeliverer(mockNative);

    const res = await deliverTextFile({
      content: 'BEGIN:VCALENDAR',
      filename: 'test:file.ics',
      mimeType: 'text/calendar',
    });
    expect(res).toEqual({ delivered: true, method: 'native' });
    expect(mockNative).toHaveBeenCalledWith(
      expect.objectContaining({ filename: 'test-file.ics' }),
    );

    mockNative.mockResolvedValueOnce({ delivered: false, method: 'cancelled' as const });
    const cancelled = await deliverTextFile({
      content: '{}',
      filename: 'backup.json',
      mimeType: 'application/json',
    });
    expect(cancelled).toEqual({ delivered: false, method: 'cancelled' });
  });

  it('falls back safely when native deliverer throws in headless/node env', async () => {
    registerNativeFileDeliverer(async () => {
      throw new Error('native unavailable');
    });
    const res = await deliverTextFile({
      content: 'hello',
      filename: 'test.txt',
      mimeType: 'text/plain',
    });
    expect(res.delivered).toBe(false);
    expect(res.method).toBe('cancelled');
  });
});
