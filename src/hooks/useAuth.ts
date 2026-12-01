import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { getSupabaseClient, isSupabaseConfigured } from '../services/supabase';
import { createRequestId, logEvent, maskEmail, measureAsync } from '../utils/logger';

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(isSupabaseConfigured);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    let isActive = true;
    let unsubscribe: (() => void) | undefined;
    if (!isSupabaseConfigured) {
      logEvent({
        level: 'warn',
        msg: 'supabase_no_configurado',
      });
      return;
    }

    const reqId = createRequestId('auth_session');

    Promise.resolve()
      .then(() => {
        if (!isActive) return null;
        const supabase = getSupabaseClient();
        const { data: { subscription } } = supabase.auth.onAuthStateChange(
          (event, nextSession) => {
            if (isActive) {
              setSession(nextSession);
              setAuthError('');
              logEvent({
                level: 'info',
                msg: 'auth_estado_cambiado',
                requestId: createRequestId('auth_event'),
                data: {
                  event,
                  authenticated: Boolean(nextSession),
                  userId: nextSession?.user?.id,
                  email: maskEmail(nextSession?.user?.email),
                },
              });
            }
          },
        );
        unsubscribe = () => subscription.unsubscribe();
        return measureAsync({
          msg: 'auth_sesion_obtenida',
          requestId: reqId,
          run: async () => {
            const result = await supabase.auth.getSession();
            if (result.error) throw result.error;
            return result.data.session;
          },
        });
      })
      .then((currentSession) => {
        if (isActive) setSession(currentSession ?? null);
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
    const reqId = createRequestId('auth_signin');
    await measureAsync({
      msg: 'auth_inicio_sesion',
      requestId: reqId,
      data: { email: maskEmail(email) },
      run: async () => {
        const { error } = await getSupabaseClient().auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
      },
    });
  }

  async function signUp(name: string, email: string, password: string) {
    const reqId = createRequestId('auth_signup');
    const data = await measureAsync({
      msg: 'auth_registro',
      requestId: reqId,
      data: { email: maskEmail(email) },
      run: async () => {
        const result = await getSupabaseClient().auth.signUp({
          email,
          password,
          options: {
            data: { full_name: name.trim() },
          },
        });
        if (result.error) throw result.error;
        return result.data;
      },
    });
    return Boolean(data.session);
  }

  async function updateProfileName(name: string) {
    const normalizedName = name.trim();
    const reqId = createRequestId('auth_update_name');
    if (!normalizedName) {
      logEvent({
        level: 'warn',
        msg: 'auth_nombre_vacio',
        requestId: reqId,
      });
      throw new Error('Ingresa tu nombre.');
    }

    const data = await measureAsync({
      msg: 'auth_nombre_actualizado',
      requestId: reqId,
      run: async () => {
        const result = await getSupabaseClient().auth.updateUser({
          data: { full_name: normalizedName },
        });
        if (result.error) throw result.error;
        return result.data;
      },
    });

    if (data.user) {
      setSession((currentSession) =>
        currentSession ? { ...currentSession, user: data.user } : currentSession
      );
    }
  }

  async function signOut() {
    const reqId = createRequestId('auth_signout');
    await measureAsync({
      msg: 'auth_cierre_sesion',
      requestId: reqId,
      data: { userId: session?.user?.id },
      run: async () => {
        const { error } = await getSupabaseClient().auth.signOut();
        if (error) throw error;
      },
    });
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