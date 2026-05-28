export type FileStatus = 'idle' | 'processing' | 'complete' | 'error' | 'terminated';
export type ProcessingMode = 'worker' | 'main';

export interface UploadFile {
  id: string;
  file: File;
  status: FileStatus;
  progress: number;
  stage: string;
  mode: ProcessingMode;
  result?: ProcessedFile;
  error?: string;
  duration?: number;
  startTime?: number;
  workerRef?: Worker;
}

export interface ProcessedFile {
  id: string;
  name: string;
  size: number;
  type: string;
  checksum: string;
  thumbnail?: string;
  metadata: Record<string, string | number>;
  chunks: number;
}

export interface DebugLog {
  id: string;
  timestamp: number;
  level: 'info' | 'warn' | 'error' | 'success' | 'worker';
  message: string;
  data?: unknown;
  fileId?: string;
  thread: 'main' | 'worker';
}

export interface BenchmarkResult {
  fileId: string;
  fileName: string;
  fileSize: number;
  workerDuration?: number;
  mainDuration?: number;
}
