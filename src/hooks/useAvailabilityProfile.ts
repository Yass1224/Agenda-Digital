import { useEffect, useState } from 'react';
import {
  loadAvailabilityProfile,
  saveAvailabilityProfile as persistAvailabilityProfile,
} from '../services/availabilityProfileStorage';
import type { AvailabilityProfile } from '../types/availabilityProfile';

export function useAvailabilityProfile(userId: string) {
  const [profile, setProfile] = useState<AvailabilityProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let isActive = true;

    loadAvailabilityProfile(userId)
      .then((savedProfile) => {
        if (isActive) setProfile(savedProfile);
      })
      .catch((error: unknown) => {
        if (isActive) {
          setLoadError(
            error instanceof Error ? error.message : 'No se pudo cargar el horario guardado.',
          );
        }
      })
      .finally(() => {
        if (isActive) setIsLoading(false);
      });

    return () => {
      isActive = false;
    };
  }, [userId, loadAttempt]);

  async function saveProfile(nextProfile: AvailabilityProfile) {
    await persistAvailabilityProfile(userId, nextProfile);
    setProfile(nextProfile);
    setLoadError('');
  }

  return {
    profile,
    isLoading,
    loadError,
    retryLoad: () => {
      setIsLoading(true);
      setLoadError('');
      setLoadAttempt((attempt) => attempt + 1);
    },
    saveProfile,
  };
}