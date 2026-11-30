import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import type { Task } from '../types/task';
import {
  reconcileTaskReminders,
  requestTaskReminderPermissions,
} from '../services/taskReminders';
import { createRequestId, logEvent, measureAsync } from '../utils/logger';

export type ReminderTiming = 'ten-minutes' | 'custom';

export type ReminderPreferences = {
  enabled: boolean;
  timing: ReminderTiming;
  customMinutes: number;
};

const DEFAULT_PREFERENCES: ReminderPreferences = {
  enabled: false,
  timing: 'ten-minutes',
  customMinutes: 15,
};

export function useTaskReminders(
  userId: string,
  tasks: Task[],
  tasksReady: boolean,
) {
  const preferenceKey = `@agenda-digital/task-reminders/${userId}`;
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const minutesBefore = preferences.timing === 'ten-minutes'
    ? 10
    : preferences.customMinutes;

  useEffect(() => {
    let isActive = true;

    async function loadPreferences() {
      const reqId = createRequestId('rem_load');
      try {
        const savedPreferences = await AsyncStorage.getItem(preferenceKey);
        const restoredPreferences = parsePreferences(savedPreferences);
        if (isActive) setPreferences(restoredPreferences);
      } catch (loadError) {
        logEvent({
          level: 'error',
          msg: 'recordatorios_preferencias_invalidas',
          requestId: reqId,
          data: { userId, error: loadError },
        });
        if (isActive) setError(getErrorMessage(loadError));
      } finally {
        if (isActive) setIsLoading(false);
      }
    }

    void loadPreferences();
    return () => {
      isActive = false;
    };
  }, [preferenceKey, userId]);

  useEffect(() => {
    if (isLoading || !tasksReady) return;
    let isActive = true;
    const reqId = createRequestId('rem_reconcile');

    void measureAsync({
      msg: 'recordatorios_reconciliados',
      requestId: reqId,
      data: {
        userId,
        enabled: preferences.enabled,
        tasksCount: tasks.length,
        minutesBefore,
      },
      run: () => reconcileTaskReminders(preferences.enabled, tasks, minutesBefore),
    }).catch((syncError: unknown) => {
      if (isActive) setError(getErrorMessage(syncError));
    });

    return () => {
      isActive = false;
    };
  }, [isLoading, minutesBefore, preferences.enabled, tasks, tasksReady, userId]);

  async function setRemindersEnabled(enabled: boolean) {
    const reqId = createRequestId('rem_toggle');
    setIsSaving(true);
    setError('');
    try {
      if (enabled && !(await requestTaskReminderPermissions())) {
        logEvent({
          level: 'warn',
          msg: 'recordatorios_permiso_denegado',
          requestId: reqId,
          data: { userId },
        });
        throw new Error(
          'No se concedió permiso para mostrar notificaciones en el teléfono.',
        );
      }

      const nextPreferences = { ...preferences, enabled };
      await AsyncStorage.setItem(preferenceKey, JSON.stringify(nextPreferences));
      setPreferences(nextPreferences);
      logEvent({
        level: 'info',
        msg: enabled ? 'recordatorios_activados' : 'recordatorios_desactivados',
        requestId: reqId,
        data: { userId, minutesBefore },
      });
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setIsSaving(false);
    }
  }

  async function saveReminderTiming(
    timing: ReminderTiming,
    customMinutes: number,
  ): Promise<boolean> {
    const reqId = createRequestId('rem_timing');
    if (
      timing === 'custom' &&
      (!Number.isInteger(customMinutes) ||
        customMinutes < 1 ||
        customMinutes > 1440)
    ) {
      logEvent({
        level: 'warn',
        msg: 'recordatorios_tiempo_invalido',
        requestId: reqId,
        data: { userId, timing, customMinutes },
      });
      setError('El tiempo personalizado debe estar entre 1 y 1440 minutos.');
      return false;
    }

    setIsSaving(true);
    setError('');
    try {
      const nextPreferences = { ...preferences, timing, customMinutes };
      await AsyncStorage.setItem(preferenceKey, JSON.stringify(nextPreferences));
      setPreferences(nextPreferences);
      logEvent({
        level: 'info',
        msg: 'recordatorios_tiempo_guardado',
        requestId: reqId,
        data: { userId, timing, customMinutes },
      });
      return true;
    } catch (saveError) {
      logEvent({
        level: 'error',
        msg: 'recordatorios_tiempo_error',
        requestId: reqId,
        data: { userId, error: saveError },
      });
      setError(getErrorMessage(saveError));
      return false;
    } finally {
      setIsSaving(false);
    }
  }

  return {
    enabled: preferences.enabled,
    timing: preferences.timing,
    customMinutes: preferences.customMinutes,
    minutesBefore,
    isLoading,
    isSaving,
    error,
    setRemindersEnabled,
    saveReminderTiming,
  };
}

function parsePreferences(value: string | null): ReminderPreferences {
  if (value === null) return DEFAULT_PREFERENCES;

  let parsedValue: unknown;
  try {
    parsedValue = JSON.parse(value);
  } catch {
    throw new Error('Las preferencias de recordatorio guardadas no son válidas.');
  }

  if (
    typeof parsedValue !== 'object' ||
    parsedValue === null ||
    !('enabled' in parsedValue) ||
    typeof parsedValue.enabled !== 'boolean' ||
    !('timing' in parsedValue) ||
    (parsedValue.timing !== 'ten-minutes' && parsedValue.timing !== 'custom') ||
    !('customMinutes' in parsedValue) ||
    typeof parsedValue.customMinutes !== 'number' ||
    !Number.isInteger(parsedValue.customMinutes) ||
    parsedValue.customMinutes < 1 ||
    parsedValue.customMinutes > 1440
  ) {
    throw new Error('Las preferencias de recordatorio guardadas no son válidas.');
  }

  return {
    enabled: parsedValue.enabled,
    timing: parsedValue.timing,
    customMinutes: parsedValue.customMinutes,
  };
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'No se pudieron actualizar los recordatorios.';
}