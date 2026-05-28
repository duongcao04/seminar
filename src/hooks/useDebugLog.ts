import { useState, useCallback } from 'react';
import type { DebugLog } from '../types';

let logIdCounter = 0;

export function useDebugLog() {
  const [logs, setLogs] = useState<DebugLog[]>([]);

  const addLog = useCallback((
    level: DebugLog['level'],
    message: string,
    thread: DebugLog['thread'] = 'main',
    data?: unknown,
    fileId?: string
  ) => {
    const log: DebugLog = {
      id: String(++logIdCounter),
      timestamp: Date.now(),
      level,
      message,
      thread,
      data,
      fileId,
    };
    setLogs(prev => [log, ...prev].slice(0, 200));
    return log;
  }, []);

  const clearLogs = useCallback(() => setLogs([]), []);

  return { logs, addLog, clearLogs };
}
