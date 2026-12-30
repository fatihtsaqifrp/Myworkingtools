import { createContext, useContext } from 'react';
import type { ToolId } from '../../types';
import type { FileTarget } from '../../utils/pending-tool-files';

export const ToolFileHandoff = createContext<{
  activeTool: ToolId;
  send: (target: FileTarget, file: File) => boolean;
  take: (target: FileTarget) => File | null;
} | null>(null);

export function useToolFileHandoff() {
  return useContext(ToolFileHandoff);
}
