type FileTarget = 'ocr' | 'protect';

const pendingFiles = new Map<FileTarget, File>();

export function setPendingToolFile(target: FileTarget, file: File) {
  pendingFiles.set(target, file);
}

export function takePendingToolFile(target: FileTarget) {
  const file = pendingFiles.get(target) ?? null;
  pendingFiles.delete(target);
  return file;
}
