import { useState } from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ReminderSettings } from '../notifications/ReminderSettings';
import type { ReminderTiming } from '../../hooks/useTaskReminders';
import type { AvailabilityProfile } from '../../types/availabilityProfile';

type UserProfileScreenProps = {
  displayName: string;
  email: string;
  createdAt: string;
  profile: AvailabilityProfile;
  calendarSyncEnabled: boolean;
  calendarSyncLoading: boolean;
  calendarSyncError: string;
  calendarEventCount: number;
  remindersEnabled: boolean;
  reminderTiming: ReminderTiming;
  reminderCustomMinutes: number;
  remindersLoading: boolean;
  remindersSaving: boolean;
  remindersError: string;
  onBack: () => void;
  onEditAvailability: () => void;
  onToggleCalendarSync: (enabled: boolean) => void;
  onRefreshCalendar: () => void;
  onToggleReminders: (enabled: boolean) => void;
  onSaveReminderTiming: (
    timing: ReminderTiming,
    customMinutes: number,
  ) => Promise<boolean>;
  onSaveName: (name: string) => Promise<void>;
  onSignOut: () => Promise<void>;
};

export function UserProfileScreen({
  displayName,
  email,
  createdAt,
  profile,
  calendarSyncEnabled,
  calendarSyncLoading,
  calendarSyncError,
  calendarEventCount,
  remindersEnabled,
  reminderTiming,
  reminderCustomMinutes,
  remindersLoading,
  remindersSaving,
  remindersError,
  onBack,
  onEditAvailability,
  onToggleCalendarSync,
  onRefreshCalendar,
  onToggleReminders,
  onSaveReminderTiming,
  onSaveName,
  onSignOut,
}: UserProfileScreenProps) {
  const [name, setName] = useState(displayName);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  async function handleSaveName() {
    const normalizedName = name.trim();
    if (!normalizedName) {
      setError('Ingresa tu nombre para guardarlo.');
      setSuccessMessage('');
      return;
    }

    setIsSubmitting(true);
    setError('');
    setSuccessMessage('');
    try {
      await onSaveName(normalizedName);
      setName(normalizedName);
      setSuccessMessage('Nombre actualizado correctamente.');
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'No se pudo actualizar el nombre.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSignOut() {
    setIsSubmitting(true);
    setError('');
    try {
      await onSignOut();
    } catch (signOutError) {
      setError(
        signOutError instanceof Error
          ? signOutError.message
          : 'No se pudo cerrar la sesión.',
      );
      setIsSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable
          accessibilityRole="button"
          onPress={onBack}
          style={styles.backButton}
        >
          <Text style={styles.backButtonText}>Volver a mi agenda</Text>
        </Pressable>

        <View style={styles.profileHeading}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{getInitial(name || email)}</Text>
          </View>
          <View style={styles.headingText}>
            <Text style={styles.eyebrow}>MI CUENTA</Text>
            <Text style={styles.title}>Perfil</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Datos personales</Text>
          <Text style={styles.label}>NOMBRE</Text>
          <TextInput
            accessibilityLabel="Nombre del perfil"
            autoCapitalize="words"
            autoComplete="name"
            editable={!isSubmitting}
            onChangeText={(value) => {
              setName(value);
              setError('');
              setSuccessMessage('');
            }}
            placeholder="Tu nombre"
            placeholderTextColor="#85877F"
            style={styles.nameInput}
            value={name}
          />

          <Text style={styles.label}>CORREO ELECTRÓNICO</Text>
          <Text selectable style={styles.readOnlyValue}>{email}</Text>

          <Text style={styles.label}>CUENTA CREADA</Text>
          <Text style={styles.readOnlyValue}>{formatCreatedAt(createdAt)}</Text>

          {error ? (
            <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
          ) : successMessage ? (
            <Text accessibilityLiveRegion="polite" style={styles.success}>
              {successMessage}
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            disabled={isSubmitting}
            onPress={() => {
              void handleSaveName();
            }}
            style={({ pressed }) => [
              styles.primaryButton,
              isSubmitting && styles.buttonDisabled,
              pressed && !isSubmitting && styles.buttonPressed,
            ]}
          >
            <Text style={styles.primaryButtonText}>
              {isSubmitting ? 'Guardando…' : 'Guardar nombre'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Mi disponibilidad</Text>
          {profile.blocks.length === 0 ? (
            <Text style={styles.emptyMessage}>No hay horarios configurados.</Text>
          ) : (
            profile.blocks.map((block) => (
              <View key={block.id} style={styles.availabilityRow}>
                <Text style={styles.availabilityLabel}>{block.label}</Text>
                <Text style={styles.availabilityTime}>
                  {block.start}–{block.end}
                </Text>
              </View>
            ))
          )}
          <Pressable
            accessibilityRole="button"
            onPress={onEditAvailability}
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed && styles.secondaryButtonPressed,
            ]}
          >
            <Text style={styles.secondaryButtonText}>Editar horario</Text>
          </Pressable>
        </View>

        <Text style={styles.preferencesHeading}>Preferencias de agenda</Text>
        <View style={styles.card}>
          <View style={styles.calendarHeader}>
            <View style={styles.calendarDetails}>
              <Text style={styles.sectionTitle}>Calendario del teléfono</Text>
              <Text style={styles.preferenceCaption}>
                {calendarSyncLoading
                  ? 'Leyendo eventos…'
                  : calendarSyncEnabled
                    ? `${calendarEventCount} ${calendarEventCount === 1 ? 'evento' : 'eventos'} de hoy`
                    : 'Incluye tus compromisos al organizar'}
              </Text>
            </View>
            <Switch
              accessibilityLabel="Sincronizar calendario del teléfono"
              disabled={calendarSyncLoading}
              onValueChange={onToggleCalendarSync}
              trackColor={{ false: '#CDD2C8', true: '#8BA98D' }}
              value={calendarSyncEnabled}
            />
          </View>
          {calendarSyncEnabled ? (
            <Pressable
              accessibilityRole="button"
              disabled={calendarSyncLoading}
              onPress={onRefreshCalendar}
              style={({ pressed }) => [
                styles.refreshButton,
                calendarSyncLoading && styles.buttonDisabled,
                pressed && !calendarSyncLoading && styles.refreshButtonPressed,
              ]}
            >
              <Text style={styles.refreshButtonText}>
                {calendarSyncLoading ? 'Actualizando eventos…' : 'Actualizar eventos'}
              </Text>
            </Pressable>
          ) : null}
          {calendarSyncError ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {calendarSyncError}
            </Text>
          ) : null}
        </View>

        {remindersLoading ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Recordatorios de tareas</Text>
            <Text style={styles.preferenceCaption}>Cargando preferencias…</Text>
          </View>
        ) : (
          <ReminderSettings
            customMinutes={reminderCustomMinutes}
            enabled={remindersEnabled}
            error={remindersError}
            isSaving={remindersSaving}
            onEnabledChange={onToggleReminders}
            onSaveTiming={onSaveReminderTiming}
            timing={reminderTiming}
          />
        )}

        <Pressable
          accessibilityRole="button"
          disabled={isSubmitting}
          onPress={() => {
            void handleSignOut();
          }}
          style={({ pressed }) => [
            styles.signOutButton,
            isSubmitting && styles.buttonDisabled,
            pressed && !isSubmitting && styles.signOutButtonPressed,
          ]}
        >
          <Text style={styles.signOutButtonText}>Cerrar sesión</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function getInitial(value: string): string {
  return value.trim().charAt(0).toLocaleUpperCase('es-MX') || 'P';
}

function formatCreatedAt(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'No disponible';

  return new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: '#F6F5EF',
    flex: 1,
  },
  content: {
    flexGrow: 1,
    padding: 24,
    paddingBottom: 36,
  },
  backButton: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    minHeight: 44,
    paddingRight: 12,
  },
  backButtonText: {
    color: '#35563F',
    fontSize: 13,
    fontWeight: '700',
  },
  profileHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    marginBottom: 22,
    marginTop: 10,
  },
  avatar: {
    alignItems: 'center',
    backgroundColor: '#DCE9DB',
    borderRadius: 28,
    height: 56,
    justifyContent: 'center',
    marginRight: 14,
    width: 56,
  },
  avatarText: {
    color: '#35563F',
    fontSize: 23,
    fontWeight: '700',
  },
  headingText: {
    flex: 1,
  },
  eyebrow: {
    color: '#68756A',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  title: {
    color: '#202820',
    fontSize: 30,
    fontWeight: '700',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E1E3DA',
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 14,
    padding: 16,
  },
  sectionTitle: {
    color: '#293129',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
  },
  preferencesHeading: {
    color: '#202820',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 10,
    marginTop: 6,
  },
  calendarHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 48,
  },
  calendarDetails: {
    flex: 1,
    paddingRight: 8,
  },
  preferenceCaption: {
    color: '#68756A',
    fontSize: 12,
    lineHeight: 17,
    marginTop: 4,
  },
  refreshButton: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    marginTop: 8,
    minHeight: 38,
    paddingHorizontal: 4,
  },
  refreshButtonPressed: {
    opacity: 0.65,
  },
  refreshButtonText: {
    color: '#35563F',
    fontSize: 12,
    fontWeight: '700',
  },
  label: {
    color: '#68756A',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 6,
    marginTop: 12,
  },
  nameInput: {
    borderColor: '#CDD8CC',
    borderRadius: 8,
    borderWidth: 1,
    color: '#202820',
    fontSize: 15,
    minHeight: 46,
    paddingHorizontal: 12,
  },
  readOnlyValue: {
    color: '#293129',
    fontSize: 14,
    lineHeight: 20,
    paddingVertical: 5,
  },
  error: {
    color: '#9A382A',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 12,
  },
  success: {
    color: '#35563F',
    fontSize: 12,
    marginTop: 12,
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: '#35563F',
    borderRadius: 8,
    justifyContent: 'center',
    marginTop: 16,
    minHeight: 46,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  buttonPressed: {
    backgroundColor: '#294631',
  },
  emptyMessage: {
    color: '#68756A',
    fontSize: 13,
    lineHeight: 20,
    paddingVertical: 8,
  },
  availabilityRow: {
    alignItems: 'center',
    borderBottomColor: '#EEF0E9',
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 42,
  },
  availabilityLabel: {
    color: '#293129',
    flex: 1,
    fontSize: 13,
    paddingRight: 8,
  },
  availabilityTime: {
    color: '#507056',
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
  },
  secondaryButton: {
    alignItems: 'center',
    backgroundColor: '#E8EDE4',
    borderColor: '#CDD8CC',
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    marginTop: 14,
    minHeight: 44,
  },
  secondaryButtonPressed: {
    backgroundColor: '#DCE9DB',
  },
  secondaryButtonText: {
    color: '#35563F',
    fontSize: 13,
    fontWeight: '700',
  },
  signOutButton: {
    alignItems: 'center',
    borderColor: '#D8C8C3',
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    marginTop: 4,
    minHeight: 46,
  },
  signOutButtonPressed: {
    backgroundColor: '#F1E7E4',
  },
  signOutButtonText: {
    color: '#8E3D2B',
    fontSize: 13,
    fontWeight: '700',
  },
});
