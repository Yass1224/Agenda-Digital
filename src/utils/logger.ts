import AsyncStorage from '@react-native-async-storage/async-storage';

export type LogLevel = 'info' | 'warn' | 'error';

export type LogEntry = {
  time: string;
  level: LogLevel;
  msg: string;
  requestId: string;
  duracion_ms?: number;
  codigoDeSoporte?: string;
  data?: Record<string, unknown>;
};

const LOG_STORAGE_KEY = '@agenda_digital:logs_v1';
const MAX_LOGS = 500;
const SLOW_THRESHOLD_MS = 800;

let memoryLogs: LogEntry[] = [];
let hydrated = false;

export function createRequestId(prefix = 'req'): string {
  const randomPart = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${randomPart}`;
}

export function maskEmail(email?: string | null): string | undefined {
  if (!email) return undefined;
  const [user, domain] = email.split('@');
  if (!user || !domain) return '***';
  const visible = user.slice(0, 1);
  return `${visible}***@${domain}`;
}

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 3 || value === null || value === undefined) {
    return value;
  }
  if (typeof value === 'string') {
    return value.length > 300 ? `${value.slice(0, 300)}...` : value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
    };
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      const lowerKey = key.toLowerCase();
      if (
        lowerKey.includes('password') ||
        lowerKey.includes('token') ||
        lowerKey.includes('secret') ||
        lowerKey.includes('authorization') ||
        lowerKey.includes('card') ||
        lowerKey.includes('cvv')
      ) {
        clean[key] = '[REDACTED]';
      } else if (lowerKey.includes('email') && typeof val === 'string') {
        clean[key] = maskEmail(val);
      } else {
        clean[key] = sanitizeValue(val, depth + 1);
      }
    }
    return clean;
  }
  return String(value);
}

async function ensureHydrated(): Promise<void> {
  if (hydrated) return;
  hydrated = true;
  try {
    const raw = await AsyncStorage.getItem(LOG_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      memoryLogs = parsed.slice(-MAX_LOGS);
    }
  } catch {
    memoryLogs = [];
  }
}

async function persistLogs(): Promise<void> {
  try {
    await AsyncStorage.setItem(LOG_STORAGE_KEY, JSON.stringify(memoryLogs.slice(-MAX_LOGS)));
  } catch {
  }
}

function emit(entry: LogEntry): void {
  const line = JSON.stringify(entry);
  if (entry.level === 'error') {
    console.error(line);
  } else if (entry.level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }

  memoryLogs = [...memoryLogs.slice(-(MAX_LOGS - 1)), entry];
  void ensureHydrated().then(() => persistLogs());
}

export function logEvent(params: {
  level: LogLevel;
  msg: string;
  requestId?: string;
  duracion_ms?: number;
  data?: Record<string, unknown>;
}): string {
  const requestId = params.requestId || createRequestId();
  const sanitizedData = params.data
    ? (sanitizeValue(params.data) as Record<string, unknown>)
    : undefined;

  const entry: LogEntry = {
    time: new Date().toISOString(),
    level: params.level,
    msg: params.msg,
    requestId,
    ...(typeof params.duracion_ms === 'number'
      ? { duracion_ms: Math.max(0, Math.round(params.duracion_ms)) }
      : {}),
    ...(params.level === 'error' ? { codigoDeSoporte: requestId } : {}),
    ...(sanitizedData && Object.keys(sanitizedData).length > 0
      ? { data: sanitizedData }
      : {}),
  };

  emit(entry);
  return requestId;
}

export async function measureAsync<T>(params: {
  msg: string;
  requestId?: string;
  data?: Record<string, unknown>;
  slowMsg?: string;
  run: () => Promise<T>;
}): Promise<T> {
  const requestId = params.requestId || createRequestId();
  const startedAt = Date.now();
  try {
    const result = await params.run();
    const duration = Date.now() - startedAt;
    if (duration >= SLOW_THRESHOLD_MS) {
      logEvent({
        level: 'warn',
        msg: params.slowMsg || `${params.msg}_lento`,
        requestId,
        duracion_ms: duration,
        data: params.data,
      });
    } else {
      logEvent({
        level: 'info',
        msg: params.msg,
        requestId,
        duracion_ms: duration,
        data: params.data,
      });
    }
    return result;
  } catch (error) {
    const duration = Date.now() - startedAt;
    logEvent({
      level: 'error',
      msg: `${params.msg}_error`,
      requestId,
      duracion_ms: duration,
      data: {
        ...params.data,
        error,
      },
    });
    throw error;
  }
}

export async function getStoredLogs(): Promise<LogEntry[]> {
  await ensureHydrated();
  return [...memoryLogs];
}

export async function exportLogsAsJsonl(): Promise<string> {
  const logs = await getStoredLogs();
  return logs.map((entry) => JSON.stringify(entry)).join('\n');
}

export async function clearStoredLogs(): Promise<void> {
  memoryLogs = [];
  hydrated = true;
  try {
    await AsyncStorage.removeItem(LOG_STORAGE_KEY);
  } catch {
  }
}