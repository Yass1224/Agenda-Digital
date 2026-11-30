import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import {
  hasNativeCalendarPermission,
  loadTodayNativeCalendarEvents,
  requestNativeCalendarPermission,
} from '../services/nativeCalendar';
import type { NativeCalendarEvent } from '../types/nativeCalendarEvent';
import { createRequestId, logEvent, measureAsync } from '../utils/logger';

export function useNativeCalendar(userId: string) {
  const preferenceKey = `@agenda-digital/native-calendar/${userId}`;
  const [isEnabled, setIsEnabled] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [events, setEvents] = useState<NativeCalendarEvent[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let isActive = true;

    async function restoreCalendarSync() {
      const reqId = createRequestId('cal_restore');
      try {
        const savedPreference = await AsyncStorage.getItem(preferenceKey);
        if (savedPreference !== 'true') return;

        if (isActive) setIsEnabled(true);
        const hasPermission = await hasNativeCalendarPermission();
        if (!hasPermission) {
          await AsyncStorage.setItem(preferenceKey, 'false');
          logEvent({
            level: 'warn',
            msg: 'calendario_permiso_revocado',
            requestId: reqId,
            data: { userId },
          });
          if (isActive) {
            setIsEnabled(false);
            setError('El permiso del calendario ya no está disponible. Activa la sincronización para volver a autorizarla.');
          }
          return;
        }

        const loadedEvents = await measureAsync({
          msg: 'calendario_eventos_cargados',
          requestId: reqId,
          data: { userId },
          run: () => loadTodayNativeCalendarEvents(),
        });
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
  }, [preferenceKey, userId]);

  async function setCalendarSyncEnabled(enabled: boolean) {
    const reqId = createRequestId('cal_toggle');
    setIsLoading(true);
    setError('');
    try {
      if (!enabled) {
        await AsyncStorage.setItem(preferenceKey, 'false');
        setIsEnabled(false);
        setEvents([]);
        logEvent({
          level: 'info',
          msg: 'calendario_sincronizacion_desactivada',
          requestId: reqId,
          data: { userId },
        });
        return;
      }

      const hasPermission = await requestNativeCalendarPermission();
      if (!hasPermission) {
        setIsEnabled(false);
        setEvents([]);
        logEvent({
          level: 'warn',
          msg: 'calendario_permiso_denegado',
          requestId: reqId,
          data: { userId },
        });
        setError('No se concedió permiso para leer el calendario del teléfono.');
        return;
      }

      const loadedEvents = await measureAsync({
        msg: 'calendario_sincronizacion_activada',
        requestId: reqId,
        data: { userId },
        run: () => loadTodayNativeCalendarEvents(),
      });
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

    const reqId = createRequestId('cal_refresh');
    setIsLoading(true);
    setError('');
    try {
      const hasPermission = await hasNativeCalendarPermission();
      if (!hasPermission) {
        logEvent({
          level: 'warn',
          msg: 'calendario_sin_permiso_al_actualizar',
          requestId: reqId,
          data: { userId },
        });
        throw new Error('El permiso del calendario no está disponible. Revisa los permisos de la app en Configuración.');
      }
      const loadedEvents = await measureAsync({
        msg: 'calendario_eventos_actualizados',
        requestId: reqId,
        data: { userId },
        run: () => loadTodayNativeCalendarEvents(),
      });
      setEvents(loadedEvents);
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