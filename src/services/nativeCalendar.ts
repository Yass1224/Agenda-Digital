import * as Calendar from 'expo-calendar/legacy';
import { Platform } from 'react-native';
import type { NativeCalendarEvent } from '../types/nativeCalendarEvent';

export async function requestNativeCalendarPermission(): Promise<boolean> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') {
    throw new Error('La sincronización del calendario solo está disponible en iOS y Android.');
  }

  const permission = await Calendar.requestCalendarPermissionsAsync();
  return permission.granted;
}

export async function hasNativeCalendarPermission(): Promise<boolean> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') {
    throw new Error('La sincronización del calendario solo está disponible en iOS y Android.');
  }

  const permission = await Calendar.getCalendarPermissionsAsync();
  return permission.granted;
}

export async function loadTodayNativeCalendarEvents(): Promise<NativeCalendarEvent[]> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') {
    throw new Error('La sincronización del calendario solo está disponible en iOS y Android.');
  }

  const dayStart = new Date();
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(dayStart);
  dayEnd.setDate(dayEnd.getDate() + 1);
  const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  if (calendars.length === 0) return [];

  const nativeEvents = await Calendar.getEventsAsync(
    calendars.map(({ id }) => id),
    dayStart,
    dayEnd,
  );

  return nativeEvents.flatMap((event): NativeCalendarEvent[] => {
    const startDate = toDate(event.startDate);
    const endDate = toDate(event.endDate);
    if (!startDate || !endDate) return [];

    if (event.allDay) {
      return [{
        id: event.id,
        title: event.title.trim() || 'Evento del calendario',
        startMinute: 0,
        endMinute: 24 * 60,
        allDay: true,
      }];
    }

    const startMinute = Math.max(0, getMinuteOfDay(startDate, dayStart));
    const endMinute = Math.min(24 * 60, getMinuteOfDay(endDate, dayStart));
    if (endMinute <= startMinute) return [];

    return [{
      id: event.id,
      title: event.title.trim() || 'Evento del calendario',
      startMinute: Math.floor(startMinute),
      endMinute: Math.ceil(endMinute),
      allDay: false,
    }];
  }).sort((first, second) =>
    first.startMinute - second.startMinute || first.title.localeCompare(second.title),
  );
}

function toDate(value: string | Date): Date | null {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getMinuteOfDay(date: Date, dayStart: Date): number {
  const dateDay = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const startDay = Date.UTC(dayStart.getFullYear(), dayStart.getMonth(), dayStart.getDate());
  const dayOffset = (dateDay - startDay) / (24 * 60 * 60 * 1000);
  const minuteWithinDay =
    date.getHours() * 60 +
    date.getMinutes() +
    date.getSeconds() / 60 +
    date.getMilliseconds() / 60_000;

  return dayOffset * 24 * 60 + minuteWithinDay;
}
