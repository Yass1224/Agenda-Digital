import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import type { Task } from '../types/task';
import {
  reconcileTaskReminders,
  requestTaskReminderPermissions,
} from '../services/taskReminders';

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
      try {
        const savedPreferences = await AsyncStorage.getItem(preferenceKey);
        const restoredPreferences = parsePreferences(savedPreferences);
        if (isActive) setPreferences(restoredPreferences);
      } catch (loadError) {
        if (isActive) setError(getErrorMessage(loadError));
      } finally {
        if (isActive) setIsLoading(false);
      }
    }

    void loadPreferences();
    return () => {
      isActive = false;
    };
  }, [preferenceKey]);

  useEffect(() => {
    if (isLoading || !tasksReady) return;
    let isActive = true;

    void reconcileTaskReminders(preferences.enabled, tasks, minutesBefore)
      .catch((syncError: unknown) => {
        if (isActive) setError(getErrorMessage(syncError));
      });

    return () => {
      isActive = false;
    };
  }, [isLoading, minutesBefore, preferences.enabled, tasks, tasksReady]);

  async function setRemindersEnabled(enabled: boolean) {
    setIsSaving(true);
    setError('');
    try {
      if (enabled && !(await requestTaskReminderPermissions())) {
        throw new Error(
          'No se concedió permiso para mostrar notificaciones en el teléfono.',
        );
      }

      const nextPreferences = { ...preferences, enabled };
      await AsyncStorage.setItem(preferenceKey, JSON.stringify(nextPreferences));
      setPreferences(nextPreferences);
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
    if (
      timing === 'custom' &&
      (!Number.isInteger(customMinutes) ||
        customMinutes < 1 ||
        customMinutes > 1440)
    ) {
      setError('El tiempo personalizado debe estar entre 1 y 1440 minutos.');
      return false;
    }

    setIsSaving(true);
    setError('');
    try {
      const nextPreferences = { ...preferences, timing, customMinutes };
      await AsyncStorage.setItem(preferenceKey, JSON.stringify(nextPreferences));
      setPreferences(nextPreferences);
      return true;
    } catch (saveError) {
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
