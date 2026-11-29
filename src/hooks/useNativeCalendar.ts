import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import {
  hasNativeCalendarPermission,
  loadTodayNativeCalendarEvents,
  requestNativeCalendarPermission,
} from '../services/nativeCalendar';
import type { NativeCalendarEvent } from '../types/nativeCalendarEvent';

export function useNativeCalendar(userId: string) {
  const preferenceKey = `@agenda-digital/native-calendar/${userId}`;
  const [isEnabled, setIsEnabled] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [events, setEvents] = useState<NativeCalendarEvent[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let isActive = true;

    async function restoreCalendarSync() {
      try {
        const savedPreference = await AsyncStorage.getItem(preferenceKey);
        if (savedPreference !== 'true') return;

        if (isActive) setIsEnabled(true);
        const hasPermission = await hasNativeCalendarPermission();
        if (!hasPermission) {
          await AsyncStorage.setItem(preferenceKey, 'false');
          if (isActive) {
            setIsEnabled(false);
            setError('El permiso del calendario ya no está disponible. Activa la sincronización para volver a autorizarla.');
          }
          return;
        }

        const loadedEvents = await loadTodayNativeCalendarEvents();
        if (isActive) setEvents(loadedEvents);
      } catch (loadError) {
        if (isActive) setError(getErrorMessage(loadError));
      } finally {
        if (isActive) setIsLoading(false);
      }
    }

    void restoreCalendarSync();
    return () => {
      isActive = false;
    };
  }, [preferenceKey]);

  async function setCalendarSyncEnabled(enabled: boolean) {
    setIsLoading(true);
    setError('');
    try {
      if (!enabled) {
        await AsyncStorage.setItem(preferenceKey, 'false');
        setIsEnabled(false);
        setEvents([]);
        return;
      }

      const hasPermission = await requestNativeCalendarPermission();
      if (!hasPermission) {
        setIsEnabled(false);
        setEvents([]);
        setError('No se concedió permiso para leer el calendario del teléfono.');
        return;
      }

      const loadedEvents = await loadTodayNativeCalendarEvents();
      await AsyncStorage.setItem(preferenceKey, 'true');
      setEvents(loadedEvents);
      setIsEnabled(true);
    } catch (toggleError) {
      setError(getErrorMessage(toggleError));
    } finally {
      setIsLoading(false);
    }
  }

  async function refreshCalendarEvents() {
    if (!isEnabled) return;

    setIsLoading(true);
    setError('');
    try {
      const hasPermission = await hasNativeCalendarPermission();
      if (!hasPermission) {
        throw new Error('El permiso del calendario no está disponible. Revisa los permisos de la app en Configuración.');
      }
      setEvents(await loadTodayNativeCalendarEvents());
    } catch (refreshError) {
      setError(getErrorMessage(refreshError));
    } finally {
      setIsLoading(false);
    }
  }

  return {
    isEnabled,
    isLoading,
    events,
    error,
    setCalendarSyncEnabled,
    refreshCalendarEvents,
  };
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'No se pudo sincronizar el calendario.';
}
