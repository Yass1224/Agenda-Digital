import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { getSupabaseClient, isSupabaseConfigured } from '../services/supabase';

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(isSupabaseConfigured);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    let isActive = true;
    let unsubscribe: (() => void) | undefined;
    if (!isSupabaseConfigured) return;

    Promise.resolve()
      .then(() => {
        if (!isActive) return null;
        const supabase = getSupabaseClient();
        const { data: { subscription } } = supabase.auth.onAuthStateChange(
          (_event, nextSession) => {
            if (isActive) {
              setSession(nextSession);
              setAuthError('');
            }
          },
        );
        unsubscribe = () => subscription.unsubscribe();
        return supabase.auth.getSession();
      })
      .then((result) => {
        if (!result) return;
        if (result.error) throw result.error;
        if (isActive) setSession(result.data.session);
      })
      .catch((error: unknown) => {
        if (isActive) setAuthError(getErrorMessage(error));
      })
      .finally(() => {
        if (isActive) setIsLoading(false);
      });

    return () => {
      isActive = false;
      unsubscribe?.();
    };
  }, []);

  async function signIn(email: string, password: string) {
    const { error } = await getSupabaseClient().auth.signInWithPassword({ email, password });
    if (error) throw error;
  }

  async function signUp(name: string, email: string, password: string) {
    const { data, error } = await getSupabaseClient().auth.signUp({
      email,
      password,
      options: {
        data: { full_name: name.trim() },
      },
    });
    if (error) throw error;
    return Boolean(data.session);
  }

  async function updateProfileName(name: string) {
    const normalizedName = name.trim();
    if (!normalizedName) throw new Error('Ingresa tu nombre.');

    const { data, error } = await getSupabaseClient().auth.updateUser({
      data: { full_name: normalizedName },
    });
    if (error) throw error;
    if (data.user) {
      setSession((currentSession) =>
        currentSession ? { ...currentSession, user: data.user } : currentSession
      );
    }
  }

  async function signOut() {
    const { error } = await getSupabaseClient().auth.signOut();
    if (error) throw error;
  }

  return {
    session,
    isLoading,
    authError,
    signIn,
    signUp,
    updateProfileName,
    signOut,
  };
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Ocurrió un error inesperado.';
}
