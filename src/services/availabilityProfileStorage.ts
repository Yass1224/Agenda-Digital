import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  AvailabilityBlock,
  AvailabilityProfile,
  TimeRange,
} from '../types/availabilityProfile';
import { createRequestId, logEvent, measureAsync } from '../utils/logger';
import { getSupabaseClient } from './supabase';

const LEGACY_PROFILE_KEY = '@agenda-digital/availability-profile';
const LEGACY_BLOCKS = [
  { id: 'work', label: 'Trabajo' },
  { id: 'sleep', label: 'Sueño' },
  { id: 'breakfast', label: 'Desayuno' },
  { id: 'lunch', label: 'Comida' },
  { id: 'dinner', label: 'Cena' },
] as const;

export async function loadAvailabilityProfile(userId: string): Promise<AvailabilityProfile | null> {
  const reqId = createRequestId('profile_load');
  return measureAsync({
    msg: 'perfil_disponibilidad_cargado',
    requestId: reqId,
    data: { userId },
    run: async () => {
      const { data, error } = await getSupabaseClient()
        .from('availability_profiles')
        .select('profile')
        .eq('user_id', userId)
        .maybeSingle();
      if (error) throw error;
      if (data) {
        const profile = normalizeProfile(data.profile);
        await AsyncStorage.removeItem(LEGACY_PROFILE_KEY);
        return profile;
      }

      const legacyProfile = await AsyncStorage.getItem(LEGACY_PROFILE_KEY);
      if (!legacyProfile) return null;

      logEvent({
        level: 'warn',
        msg: 'perfil_disponibilidad_migrado_desde_local',
        requestId: reqId,
        data: { userId },
      });
      const profile = normalizeProfile(JSON.parse(legacyProfile));
      await saveAvailabilityProfile(userId, profile);
      await AsyncStorage.removeItem(LEGACY_PROFILE_KEY);
      return profile;
    },
  });
}

export async function saveAvailabilityProfile(
  userId: string,
  profile: AvailabilityProfile,
): Promise<void> {
  const reqId = createRequestId('profile_save');
  await measureAsync({
    msg: 'perfil_disponibilidad_guardado',
    requestId: reqId,
    data: { userId, blocksCount: profile.blocks.length },
    run: async () => {
      const { error } = await getSupabaseClient()
        .from('availability_profiles')
        .upsert({ user_id: userId, profile }, { onConflict: 'user_id' });
      if (error) throw error;
    },
  });
}

function normalizeProfile(value: unknown): AvailabilityProfile {
  if (!isRecord(value)) {
    throw new Error('El perfil de horarios guardado no tiene un formato válido.');
  }

  if (Array.isArray(value.blocks)) {
    const blocks = value.blocks.map((block): AvailabilityBlock => {
      if (
        !isRecord(block) ||
        typeof block.id !== 'string' ||
        typeof block.label !== 'string' ||
        typeof block.start !== 'string' ||
        typeof block.end !== 'string'
      ) {
        throw new Error('Uno de los bloques guardados no tiene un formato válido.');
      }
      return { id: block.id, label: block.label, start: block.start, end: block.end };
    });

    if (typeof value.savedAt !== 'string') {
      throw new Error('La fecha del perfil guardado no tiene un formato válido.');
    }
    return { blocks, savedAt: value.savedAt };
  }

  const blocks = LEGACY_BLOCKS.map(({ id, label }): AvailabilityBlock => {
    const range = value[id];
    if (!isTimeRange(range)) {
      throw new Error('El perfil de horarios guardado no tiene un formato válido.');
    }
    return { id, label, start: range.start, end: range.end };
  });

  return {
    blocks,
    savedAt: typeof value.savedAt === 'string' ? value.savedAt : '',
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isTimeRange(value: unknown): value is TimeRange {
  return (
    isRecord(value) &&
    typeof value.start === 'string' &&
    typeof value.end === 'string'
  );
}