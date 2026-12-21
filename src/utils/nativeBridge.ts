import {
  detectRuntimePlatform,
  registerNativeFileDeliverer,
  type DeliverFileOptions,
  type DeliverFileResult,
} from './fileDelivery';

async function deliverViaTauri(options: DeliverFileOptions): Promise<DeliverFileResult> {
  const [{ save }, { writeTextFile }] = await Promise.all([
    import('@tauri-apps/plugin-dialog'),
    import('@tauri-apps/plugin-fs'),
  ]);
  const ext = options.filename.split('.').pop()?.toLowerCase() || 'txt';
  const targetPath = await save({
    defaultPath: options.filename,
    title: options.shareTitle ?? '保存文件',
    filters: [{ name: ext.toUpperCase(), extensions: [ext] }],
  });
  if (!targetPath) {
    return { delivered: false, method: 'cancelled' };
  }
  await writeTextFile(targetPath, options.content);
  return { delivered: true, method: 'native' };
}

async function deliverViaCapacitor(options: DeliverFileOptions): Promise<DeliverFileResult> {
  const [{ Directory, Encoding, Filesystem }, { Share }] = await Promise.all([
    import('@capacitor/filesystem'),
    import('@capacitor/share'),
  ]);
  const written = await Filesystem.writeFile({
    path: options.filename,
    data: options.content,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  });
  await Share.share({
    title: options.shareTitle ?? options.filename,
    url: written.uri,
    dialogTitle: options.shareTitle ?? '选择日历或应用打开',
  });
  return { delivered: true, method: 'native' };
}

/**
 * Registers OS-native Save Dialog (Tauri Desktop) or Native Share/Open Sheet (Capacitor Android/iOS).
 * Completely no-ops in standard Web / PWA browsers.
 */
export function initNativeBridge(): void {
  const platform = detectRuntimePlatform();
  if (platform === 'tauri') {
    registerNativeFileDeliverer(deliverViaTauri);
  } else if (platform === 'capacitor') {
    registerNativeFileDeliverer(deliverViaCapacitor);
  }
}
