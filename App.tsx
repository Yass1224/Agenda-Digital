import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AvailabilityProfileForm } from './src/components/profile/AvailabilityProfileForm';
import { UserProfileScreen } from './src/components/profile/UserProfileScreen';
import { AuthenticationScreen } from './src/components/auth/AuthenticationScreen';
import {
  FloatingNavigation,
  type AgendaSection,
} from './src/components/navigation/FloatingNavigation';
import { useTaskReminders } from './src/hooks/useTaskReminders';
import { TaskComposer } from './src/components/tasks/TaskComposer';
import { TaskList } from './src/components/tasks/TaskList';
import { TodayAgenda } from './src/components/tasks/TodayAgenda';
import { useAvailabilityProfile } from './src/hooks/useAvailabilityProfile';
import { useAuth } from './src/hooks/useAuth';
import { useNativeCalendar } from './src/hooks/useNativeCalendar';
import { useTasks } from './src/hooks/useTasks';
import {
  getAvailableMinutes,
  getCalendarScheduleBlocks,
  timeToMinutes,
} from './src/utils/daySchedule';
import { isSupabaseConfigured } from './src/services/supabase';
import {
  rescheduleTaskReminderForLater,
  subscribeToTaskReminderResponses,
} from './src/services/taskReminders';

export default function App() {
  const auth = useAuth();

  if (auth.isLoading) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.loadingState]}>
        <StatusBar style="dark" />
        <ActivityIndicator color="#507056" size="large" />
      </SafeAreaView>
    );
  }

  if (!auth.session) {
    return (
      <>
        <StatusBar style="dark" />
        <AuthenticationScreen
          initialError={auth.authError}
          isConfigured={isSupabaseConfigured}
          onSignIn={auth.signIn}
          onSignUp={auth.signUp}
        />
      </>
    );
  }

  const sessionUser = auth.session.user;
  return (
    <AgendaWorkspace
      key={sessionUser.id}
      onSignOut={auth.signOut}
      accountCreatedAt={sessionUser.created_at}
      displayName={getUserDisplayName(sessionUser.user_metadata)}
      onUpdateProfileName={auth.updateProfileName}
      userEmail={sessionUser.email ?? ''}
      userId={sessionUser.id}
    />
  );
}

type AgendaWorkspaceProps = {
  userId: string;
  userEmail: string;
  displayName: string;
  accountCreatedAt: string;
  onUpdateProfileName: (name: string) => Promise<void>;
  onSignOut: () => Promise<void>;
};

function AgendaWorkspace({
  userId,
  userEmail,
  displayName,
  accountCreatedAt,
  onUpdateProfileName,
  onSignOut,
}: AgendaWorkspaceProps) {
  const {
    tasks,
    pendingTasks,
    todayTasks,
    completedTasks,
    addTask,
    moveTaskToToday,
    returnTaskToPending,
    toggleTaskCompleted,
    startTaskCountdown,
    postponeTask,
    organizeToday,
    extendTodayTask,
    isLoading: areTasksLoading,
    loadError: tasksLoadError,
    syncError: tasksSyncError,
    retryLoad: retryTasksLoad,
  } = useTasks(userId);
  const {
    profile,
    isLoading: isProfileLoading,
    loadError: profileLoadError,
    retryLoad: retryProfileLoad,
    saveProfile,
  } = useAvailabilityProfile(userId);
  const nativeCalendar = useNativeCalendar(userId);
  const taskReminders = useTaskReminders(
    userId,
    todayTasks,
    !areTasksLoading && !tasksLoadError,
  );
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [showSavedMessage, setShowSavedMessage] = useState(false);
  const [activeScreen, setActiveScreen] = useState<AgendaSection>('pending');
  const [isProfileVisible, setIsProfileVisible] = useState(false);
  const [accountError, setAccountError] = useState('');
  const [alertFeedbackMessage, setAlertFeedbackMessage] = useState('');

  const handlePostponeTaskAlert = useCallback(
    (taskId: number, snoozeMinutes = 10) => {
      const targetTask = tasks.find((task) => task.id === taskId);
      postponeTask(taskId, snoozeMinutes);
      if (targetTask) {
        void rescheduleTaskReminderForLater(
          {
            ...targetTask,
            startTime: targetTask.startTime
              ? addMinutesToTimeString(targetTask.startTime, snoozeMinutes)
              : targetTask.startTime,
            endTime: targetTask.endTime
              ? addMinutesToTimeString(targetTask.endTime, snoozeMinutes)
              : targetTask.endTime,
          },
          snoozeMinutes,
        );
      }
    },
    [postponeTask, tasks],
  );

  useEffect(() => {
    return subscribeToTaskReminderResponses((action) => {
      const targetTask = tasks.find((task) => task.id === action.taskId);
      if (!targetTask) return;

      if (action.type === 'start') {
        startTaskCountdown(targetTask.id);
        setActiveScreen('today');
        setAlertFeedbackMessage(`Conteo iniciado para "${targetTask.title}".`);
      } else if (action.type === 'snooze') {
        handlePostponeTaskAlert(targetTask.id, action.snoozeMinutes);
        setActiveScreen('today');
        setAlertFeedbackMessage(
          `Alerta de "${targetTask.title}" pospuesta ${action.snoozeMinutes} minutos.`,
        );
      }
    });
  }, [handlePostponeTaskAlert, startTaskCountdown, tasks]);

  if (areTasksLoading || isProfileLoading) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.loadingState]}>
        <StatusBar style="dark" />
        <ActivityIndicator color="#507056" size="large" />
      </SafeAreaView>
    );
  }

  if (tasksLoadError || profileLoadError) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="dark" />
        <View style={styles.loadErrorContainer}>
          <Text style={styles.loadErrorTitle}>No se pudieron cargar tus datos</Text>
          <Text style={styles.storageError}>
            {tasksLoadError || profileLoadError}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              retryTasksLoad();
              retryProfileLoad();
            }}
            style={styles.retryButton}
          >
            <Text style={styles.retryButtonText}>Reintentar</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              onSignOut().catch((error: unknown) => {
                setAccountError(
                  error instanceof Error ? error.message : 'No se pudo cerrar la sesión.',
                );
              });
            }}
            style={styles.signOutLink}
          >
            <Text style={styles.signOutLinkText}>Cerrar sesión</Text>
          </Pressable>
          {accountError ? (
            <Text accessibilityRole="alert" style={styles.storageError}>{accountError}</Text>
          ) : null}
        </View>
      </SafeAreaView>
    );
  }

  if (isProfileVisible && profile) {
    return (
      <UserProfileScreen
        createdAt={accountCreatedAt}
        displayName={displayName}
        email={userEmail}
        calendarSyncEnabled={nativeCalendar.isEnabled}
        calendarSyncLoading={nativeCalendar.isLoading}
        calendarSyncError={nativeCalendar.error}
        calendarEventCount={nativeCalendar.events.length}
        remindersEnabled={taskReminders.enabled}
        reminderTiming={taskReminders.timing}
        reminderCustomMinutes={taskReminders.customMinutes}
        remindersLoading={taskReminders.isLoading}
        remindersSaving={taskReminders.isSaving}
        remindersError={taskReminders.error}
        onBack={() => setIsProfileVisible(false)}
        onEditAvailability={() => {
          setIsProfileVisible(false);
          setShowSavedMessage(false);
          setIsEditingProfile(true);
        }}
        onToggleCalendarSync={nativeCalendar.setCalendarSyncEnabled}
        onRefreshCalendar={nativeCalendar.refreshCalendarEvents}
        onToggleReminders={taskReminders.setRemindersEnabled}
        onSaveReminderTiming={taskReminders.saveReminderTiming}
        onSaveName={onUpdateProfileName}
        onSignOut={onSignOut}
        profile={profile}
      />
    );
  }

  if (!profile || isEditingProfile) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="dark" />
        {!profile ? (
          <View style={styles.setupAccountBar}>
            <Text style={styles.setupAccountText}>{userEmail}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onSignOut().catch((error: unknown) => {
                  setAccountError(
                    error instanceof Error ? error.message : 'No se pudo cerrar la sesión.',
                  );
                });
              }}
              style={styles.signOutLink}
            >
              <Text style={styles.signOutLinkText}>Cerrar sesión</Text>
            </Pressable>
          </View>
        ) : null}
        {accountError ? (
          <Text accessibilityRole="alert" style={styles.storageError}>{accountError}</Text>
        ) : null}
        <AvailabilityProfileForm
          initialProfile={profile}
          onCancel={profile ? () => setIsEditingProfile(false) : undefined}
          onSave={async (nextProfile) => {
            await saveProfile(nextProfile);
            setIsEditingProfile(false);
            setShowSavedMessage(true);
          }}
        />
      </SafeAreaView>
    );
  }

  const calendarBlocks = getCalendarScheduleBlocks(nativeCalendar.events);
  const availableMinutes = getAvailableMinutes(todayTasks, profile, calendarBlocks);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.container}
      >
        <View style={styles.header}>
          <View style={styles.headerTitleGroup}>
            <Text style={styles.eyebrow}>AGENDA DIGITAL</Text>
            <Text style={styles.heading}>
              {activeScreen === 'pending' ? 'Pendientes' : 'Agenda de hoy'}
            </Text>
          </View>
          <View style={styles.headerActions}>
            {activeScreen === 'today' ? (
              <View
                accessible
                accessibilityLabel={`Tiempo libre: ${formatAvailableTimeForAccessibility(availableMinutes)}`}
                style={[styles.countBadge, styles.availabilityBadge]}
              >
                <Text style={styles.availabilityValue}>
                  {formatAvailableTime(availableMinutes)}
                </Text>
                <Text style={styles.availabilityLabel}>LIBRES</Text>
              </View>
            ) : (
              <View style={styles.countBadge}>
                <Text style={styles.count}>{pendingTasks.length}</Text>
                <Text style={styles.countLabel}>PEND.</Text>
              </View>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Abrir perfil de ${displayName || userEmail}`}
              onPress={() => setIsProfileVisible(true)}
              style={({ pressed }) => [
                styles.profileButton,
                pressed && styles.profileButtonPressed,
              ]}
            >
              <Text style={styles.profileButtonText}>
                {getProfileInitial(displayName, userEmail)}
              </Text>
            </Pressable>
          </View>
        </View>
        {showSavedMessage ? (
          <View style={styles.savedBanner}>
            <Text accessibilityRole="alert" style={styles.savedMessage}>
              Horario fijo guardado correctamente.
            </Text>
          </View>
        ) : null}
        {accountError ? (
          <Text accessibilityRole="alert" style={styles.storageError}>{accountError}</Text>
        ) : null}
        {tasksSyncError ? (
          <Text accessibilityRole="alert" style={styles.storageError}>
            No se pudieron sincronizar tus tareas: {tasksSyncError}
          </Text>
        ) : null}
        {activeScreen === 'pending' ? (
          <>
            <TaskComposer onAddTask={addTask} />
            <TaskList
              tasks={pendingTasks}
              completedTasks={completedTasks}
              onMoveToToday={moveTaskToToday}
            />
          </>
        ) : (
          <TodayAgenda
            externalMessage={alertFeedbackMessage}
            onOrganize={() => organizeToday(profile, calendarBlocks)}
            onExtendTask={(taskId, additionalMinutes) =>
              extendTodayTask(taskId, additionalMinutes, profile, calendarBlocks)
            }
            onReturnToPending={returnTaskToPending}
            onToggleCompleted={toggleTaskCompleted}
            onStartTaskCountdown={startTaskCountdown}
            onPostponeTaskAlert={handlePostponeTaskAlert}
            profile={profile}
            tasks={todayTasks}
            calendarEvents={nativeCalendar.events}
            calendarBlocks={calendarBlocks}
            calendarSyncEnabled={nativeCalendar.isEnabled}
          />
        )}
        <FloatingNavigation
          activeSection={activeScreen}
          onSelect={setActiveScreen}
          pendingCount={pendingTasks.length}
          todayCount={todayTasks.length}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function addMinutesToTimeString(time: string, minutesToAdd: number): string {
  const totalMinutes = timeToMinutes(time) + minutesToAdd;
  const clamped = Math.max(0, Math.min(totalMinutes, 23 * 60 + 59));
  const hours = String(Math.floor(clamped / 60)).padStart(2, '0');
  const mins = String(clamped % 60).padStart(2, '0');
  return `${hours}:${mins}`;
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F6F5EF',
  },
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  loadingState: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  headerTitleGroup: {
    flex: 1,
    paddingRight: 8,
  },
  eyebrow: {
    color: '#68756A',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: 5,
  },
  heading: {
    color: '#202820',
    fontSize: 30,
    fontWeight: '700',
  },
  countBadge: {
    alignItems: 'center',
    backgroundColor: '#DCE9DB',
    borderRadius: 12,
    height: 48,
    justifyContent: 'center',
    minWidth: 54,
    paddingHorizontal: 8,
  },
  availabilityBadge: {
    borderRadius: 12,
    height: 48,
    minWidth: 68,
    paddingHorizontal: 6,
  },
  availabilityValue: {
    color: '#35563F',
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    fontWeight: '700',
  },
  availabilityLabel: {
    color: '#507056',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  count: {
    color: '#35563F',
    fontSize: 16,
    fontVariant: ['tabular-nums'],
    fontWeight: '700',
    lineHeight: 18,
  },
  countLabel: {
    color: '#507056',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  headerActions: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  profileButton: {
    alignItems: 'center',
    backgroundColor: '#DCE9DB',
    borderColor: '#CDD8CC',
    borderRadius: 21,
    borderWidth: 1,
    height: 42,
    justifyContent: 'center',
    marginLeft: 8,
    width: 42,
  },
  profileButtonPressed: {
    backgroundColor: '#C9DCC8',
  },
  profileButtonText: {
    color: '#35563F',
    fontSize: 16,
    fontWeight: '700',
  },
  signOutLink: {
    alignSelf: 'center',
    justifyContent: 'center',
    minHeight: 44,
    marginTop: 10,
  },
  setupAccountBar: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 12,
  },
  setupAccountText: {
    color: '#68756A',
    flex: 1,
    fontSize: 13,
  },
  signOutLinkText: {
    color: '#35563F',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  savedBanner: {
    backgroundColor: '#DCE9DB',
    borderRadius: 8,
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  savedMessage: {
    color: '#35563F',
    fontSize: 13,
    fontWeight: '600',
  },
  storageError: {
    backgroundColor: '#FFF0E8',
    borderRadius: 8,
    color: '#8E3D2B',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
    padding: 12,
  },
  loadErrorContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  loadErrorTitle: {
    color: '#202820',
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  retryButton: {
    alignItems: 'center',
    backgroundColor: '#35563F',
    borderRadius: 8,
    justifyContent: 'center',
    marginTop: 18,
    minHeight: 46,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});

function formatAvailableTime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (hours === 0) return `${remainingMinutes}m`;
  return remainingMinutes === 0
    ? `${hours}h`
    : `${hours}h${String(remainingMinutes).padStart(2, '0')}m`;
}

function formatAvailableTimeForAccessibility(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (hours === 0) return `${remainingMinutes} minutos`;
  if (remainingMinutes === 0) return `${hours} horas`;
  return `${hours} horas y ${remainingMinutes} minutos`;
}

function getUserDisplayName(metadata: Record<string, unknown>): string {
  const fullName = metadata.full_name;
  if (typeof fullName === 'string' && fullName.trim()) return fullName.trim();

  const name = metadata.name;
  return typeof name === 'string' ? name.trim() : '';
}

function getProfileInitial(displayName: string, email: string): string {
  return (displayName.trim() || email.trim() || 'P')
    .charAt(0)
    .toLocaleUpperCase('es-MX');
}