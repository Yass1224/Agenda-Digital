import { useMemo, useState } from 'react';
import { ReminderSettings } from '../notifications/ReminderSettings';
import type { ReminderTiming } from '../../hooks/useTaskReminders';
import {
  Animated,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { AvailabilityProfile } from '../../types/availabilityProfile';
import type { NativeCalendarEvent } from '../../types/nativeCalendarEvent';
import type { Task } from '../../types/task';
import {
  formatTime,
  type CalendarScheduleBlock,
  getFixedScheduleBlocks,
  timeToMinutes,
  type ScheduleBlock,
} from '../../utils/daySchedule';

const HOUR_HEIGHT = 60;
const DAY_HEIGHT = 24 * HOUR_HEIGHT;

type TodayAgendaProps = {
  tasks: Task[];
  profile: AvailabilityProfile;
  externalMessage?: string;
  onOrganize: () => number;
  onExtendTask: (taskId: number, additionalMinutes: number) => number;
  onReturnToPending: (taskId: number) => void;
  onToggleCompleted: (taskId: number) => void;
  onStartTaskCountdown: (taskId: number) => void;
  onPostponeTaskAlert: (taskId: number, snoozeMinutes?: number) => void;
  calendarEvents: NativeCalendarEvent[];
  calendarBlocks: CalendarScheduleBlock[];
  calendarSyncEnabled: boolean;
  calendarSyncLoading: boolean;
  calendarSyncError: string;
  onToggleCalendarSync: (enabled: boolean) => void;
  onRefreshCalendar: () => void;
  remindersEnabled: boolean;
  reminderTiming: ReminderTiming;
  reminderCustomMinutes: number;
  remindersLoading: boolean;
  remindersSaving: boolean;
  remindersError: string;
  onToggleReminders: (enabled: boolean) => void;
  onSaveReminderTiming: (
    timing: ReminderTiming,
    customMinutes: number,
  ) => Promise<boolean>;
};

export function TodayAgenda({
  tasks,
  profile,
  externalMessage = '',
  onOrganize,
  onExtendTask,
  onReturnToPending,
  onToggleCompleted,
  onStartTaskCountdown,
  onPostponeTaskAlert,
  calendarEvents,
  calendarBlocks,
  calendarSyncEnabled,
  calendarSyncLoading,
  calendarSyncError,
  onToggleCalendarSync,
  onRefreshCalendar,
  remindersEnabled,
  reminderTiming,
  reminderCustomMinutes,
  remindersLoading,
  remindersSaving,
  remindersError,
  onToggleReminders,
  onSaveReminderTiming,
}: TodayAgendaProps) {
  const [agendaMessage, setAgendaMessage] = useState('');
  const [isExtensionPanelVisible, setIsExtensionPanelVisible] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [additionalMinutes, setAdditionalMinutes] = useState('30');
  const [extensionError, setExtensionError] = useState('');
  const visibleMessage = externalMessage || agendaMessage;

  const todayLabel = new Intl.DateTimeFormat('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());
  const scheduleBlocks: ScheduleBlock[] = [
    ...getFixedScheduleBlocks(profile),
    ...calendarBlocks,
    ...tasks.flatMap((task) => {
      if (!task.startTime || !task.endTime) return [];
      return [{
        label: task.title,
        startMinute: timeToMinutes(task.startTime),
        endMinute: timeToMinutes(task.endTime),
        kind: 'task' as const,
        taskId: task.id,
      }];
    }),
  ];

  function handleOrganize() {
    const unscheduledCount = onOrganize();
    if (unscheduledCount === 0) {
      setAgendaMessage('Tus tareas se acomodaron en los espacios disponibles.');
    } else {
      setAgendaMessage(
        `${unscheduledCount} ${unscheduledCount === 1 ? 'tarea quedó' : 'tareas quedaron'} sin espacio disponible.`,
      );
    }
  }

  function openExtensionPanel() {
    setSelectedTaskId(tasks[0]?.id ?? null);
    setAdditionalMinutes('30');
    setExtensionError('');
    setIsExtensionPanelVisible(true);
  }

  function handleExtendTask() {
    const parsedAdditionalMinutes = Number.parseInt(additionalMinutes, 10);
    if (!selectedTaskId || !Number.isInteger(parsedAdditionalMinutes) || parsedAdditionalMinutes <= 0) {
      setExtensionError('Elige una tarea e indica una cantidad de minutos mayor que cero.');
      return;
    }

    const unscheduledCount = onExtendTask(selectedTaskId, parsedAdditionalMinutes);
    const unscheduledMessage = unscheduledCount > 0
      ? ` ${unscheduledCount} ${unscheduledCount === 1 ? 'tarea quedó' : 'tareas quedaron'} sin espacio disponible.`
      : '';
    setAgendaMessage(`Se amplió el tiempo de la tarea y se actualizaron los horarios.${unscheduledMessage}`);
    setIsExtensionPanelVisible(false);
  }

  return (
    <View style={styles.container}>
      <View style={styles.listHeading}>
        <View>
          <Text style={styles.sectionTitle}>Agenda de hoy</Text>
          <Text style={styles.sectionCaption}>{todayLabel}</Text>
        </View>
        <View style={styles.countPill}>
          <Text style={styles.countPillText}>
            {tasks.length} {tasks.length === 1 ? 'TAREA' : 'TAREAS'}
          </Text>
        </View>
      </View>
      <View style={styles.actionsCard}>
        <Pressable
          accessibilityRole="button"
          disabled={tasks.length === 0}
          onPress={handleOrganize}
          style={({ pressed }) => [
            styles.organizeButton,
            tasks.length === 0 && styles.organizeButtonDisabled,
            pressed && tasks.length > 0 && styles.organizeButtonPressed,
          ]}
        >
          <Text style={styles.organizeButtonText}>Organizar día</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={tasks.length === 0}
          onPress={openExtensionPanel}
          style={({ pressed }) => [
            styles.reorganizeButton,
            tasks.length === 0 && styles.reorganizeButtonDisabled,
            pressed && tasks.length > 0 && styles.reorganizeButtonPressed,
          ]}
        >
          <Text
            style={[
              styles.reorganizeButtonText,
              tasks.length === 0 && styles.reorganizeButtonTextDisabled,
            ]}
          >
            Reajustar agenda
          </Text>
        </Pressable>
        {visibleMessage ? (
          <View style={styles.messageBanner}>
            <Text accessibilityLiveRegion="polite" style={styles.organizeMessage}>
              {visibleMessage}
            </Text>
          </View>
        ) : null}
      </View>
      <Modal
        animationType="slide"
        onRequestClose={() => setIsExtensionPanelVisible(false)}
        transparent
        visible={isExtensionPanelVisible}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.extensionPanel}>
            <Text style={styles.panelTitle}>Ampliar tiempo de una tarea</Text>
            <Text style={styles.panelDescription}>
              Elige la tarea que necesita más tiempo. Las siguientes se recorrerán para actualizar
              sus horarios.
            </Text>
            <ScrollView
              style={styles.taskOptions}
              showsVerticalScrollIndicator={false}
            >
              {tasks.map((task) => {
                const isSelected = selectedTaskId === task.id;
                return (
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    key={task.id}
                    onPress={() => {
                      setSelectedTaskId(task.id);
                      setExtensionError('');
                    }}
                    style={[
                      styles.taskOption,
                      isSelected && styles.taskOptionSelected,
                    ]}
                  >
                    <View style={styles.taskOptionText}>
                      <Text style={styles.taskOptionTitle}>{task.title}</Text>
                      <Text style={styles.taskOptionCaption}>
                        {task.startTime && task.endTime
                          ? `${task.startTime}–${task.endTime}`
                          : 'Sin espacio disponible'}
                        {' · '}{task.durationMinutes} min actuales
                      </Text>
                    </View>
                    <View style={[styles.radio, isSelected && styles.radioSelected]} />
                  </Pressable>
                );
              })}
            </ScrollView>
            <Text style={styles.inputLabel}>Minutos adicionales</Text>
            <TextInput
              accessibilityLabel="Minutos adicionales para la tarea"
              keyboardType="number-pad"
              onChangeText={(value) => {
                setAdditionalMinutes(value.replace(/[^\d]/g, ''));
                setExtensionError('');
              }}
              style={styles.minutesInput}
              value={additionalMinutes}
            />
            {extensionError ? (
              <Text accessibilityRole="alert" style={styles.extensionError}>
                {extensionError}
              </Text>
            ) : null}
            <View style={styles.panelActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setIsExtensionPanelVisible(false)}
                style={styles.cancelPanelButton}
              >
                <Text style={styles.cancelPanelText}>Cancelar</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={handleExtendTask}
                style={styles.confirmExtensionButton}
              >
                <Text style={styles.confirmExtensionText}>Ampliar tiempo</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.timelineTitle}>Horario de 24 horas</Text>
          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, styles.legendFixedDot]} />
              <Text style={styles.legendText}>Fijo</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, styles.legendCalendarDot]} />
              <Text style={styles.legendText}>Calendario</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, styles.legendTaskDot]} />
              <Text style={styles.legendText}>Tarea</Text>
            </View>
          </View>
        </View>
        <View style={styles.timelineCard}>
          <View style={styles.timeline}>
            {Array.from({ length: 25 }, (_, hour) => (
              <View
                key={hour}
                style={[styles.hourRow, { top: hour * HOUR_HEIGHT }]}
              >
                <Text style={styles.hourLabel}>
                  {hour === 24 ? '24:00' : `${String(hour).padStart(2, '0')}:00`}
                </Text>
                <View style={styles.hourLine} />
              </View>
            ))}
            {scheduleBlocks.map((block, index) => {
              const duration = block.endMinute - block.startMinute;
              return (
                <View
                  key={
                    block.taskId !== undefined
                      ? `task-${block.taskId}`
                      : block.calendarEventId !== undefined
                        ? `calendar-${block.calendarEventId}-${block.startMinute}-${index}`
                        : `${block.label}-${block.startMinute}-${index}`
                  }
                  style={[
                    styles.scheduleBlock,
                    block.kind === 'task'
                      ? styles.taskBlock
                      : block.kind === 'calendar'
                        ? styles.calendarBlock
                        : styles.fixedBlock,
                    {
                      height: Math.max(duration, 28),
                      top: block.startMinute,
                    },
                    block.kind === 'calendar' && styles.calendarBlockLayer,
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.blockTitle,
                      block.kind === 'task' && styles.taskBlockTitle,
                      block.kind === 'calendar' && styles.calendarBlockTitle,
                    ]}
                  >
                    {block.label}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.blockTime,
                      block.kind === 'task' && styles.taskBlockTime,
                      block.kind === 'calendar' && styles.calendarBlockTime,
                    ]}
                  >
                    {formatTime(block.startMinute)}–{formatTime(block.endMinute)}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        {calendarSyncEnabled ? (
          <View style={styles.calendarEventsSection}>
            <Text style={styles.timelineTitle}>Eventos del calendario</Text>
            {calendarEvents.length === 0 ? (
              <Text style={styles.calendarEmptyMessage}>No hay eventos para hoy.</Text>
            ) : (
              calendarEvents.map((event) => (
                <View key={`${event.id}-${event.startMinute}`} style={styles.calendarEventRow}>
                  <Text style={styles.calendarEventTitle}>{event.title}</Text>
                  <Text style={styles.calendarEventTime}>
                    {event.allDay
                      ? 'Todo el día'
                      : `${formatTime(event.startMinute)}–${formatTime(event.endMinute)}`}
                  </Text>
                </View>
              ))
            )}
          </View>
        ) : null}

        <View style={styles.taskHeading}>
          <Text style={styles.timelineTitle}>Tareas de hoy</Text>
          <View style={styles.captionPill}>
            <Text style={styles.captionPillText}>EN ORDEN DE AGENDA</Text>
          </View>
        </View>
        {tasks.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>Tu día está despejado</Text>
            <Text style={styles.emptyMessage}>
              Mueve una tarea de pendientes para añadirla a tu agenda de hoy.
            </Text>
          </View>
        ) : (
          tasks.map((task, index) => (
            <TodayTaskCard
              index={index}
              key={task.id}
              onPostponeAlert={(taskId) => {
                onPostponeTaskAlert(taskId, 10);
                setAgendaMessage(`Alerta de "${task.title}" pospuesta 10 minutos.`);
              }}
              onReturnToPending={onReturnToPending}
              onStartCountdown={(taskId) => {
                onStartTaskCountdown(taskId);
                setAgendaMessage(`Conteo iniciado para "${task.title}".`);
              }}
              onToggleCompleted={onToggleCompleted}
              task={task}
            />
          ))
        )}

        <View style={styles.sectionDivider} />
        <Text style={styles.timelineTitle}>Preferencias de agenda</Text>
        <View style={styles.calendarSyncCard}>
          <View style={styles.calendarSyncDetails}>
            <Text style={styles.calendarSyncTitle}>Calendario del teléfono</Text>
            <Text style={styles.calendarSyncCaption}>
              {calendarSyncLoading
                ? 'Leyendo eventos…'
                : calendarSyncEnabled
                  ? `${calendarEvents.length} ${calendarEvents.length === 1 ? 'evento' : 'eventos'} de hoy`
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
              styles.refreshCalendarButton,
              pressed && !calendarSyncLoading && styles.refreshCalendarPressed,
              calendarSyncLoading && styles.refreshCalendarDisabled,
            ]}
          >
            <Text style={styles.refreshCalendarText}>
              {calendarSyncLoading ? 'Actualizando eventos…' : 'Actualizar eventos'}
            </Text>
          </Pressable>
        ) : null}
        {calendarSyncError ? (
          <Text accessibilityRole="alert" style={styles.calendarSyncError}>
            {calendarSyncError}
          </Text>
        ) : null}
        {remindersLoading ? (
          <View style={styles.reminderLoadingCard}>
            <Text style={styles.calendarSyncCaption}>Cargando preferencias de recordatorio…</Text>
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
      </ScrollView>
    </View>
  );
}

type TodayTaskCardProps = {
  index: number;
  task: Task;
  onReturnToPending: (taskId: number) => void;
  onToggleCompleted: (taskId: number) => void;
  onStartCountdown: (taskId: number) => void;
  onPostponeAlert: (taskId: number) => void;
};

function TodayTaskCard({
  index,
  task,
  onReturnToPending,
  onToggleCompleted,
  onStartCountdown,
  onPostponeAlert,
}: TodayTaskCardProps) {
  const [translateX] = useState(() => new Animated.Value(0));
  const hasSchedule = Boolean(task.startTime && task.endTime);
  const isInProgress = !task.completed && task.status === 'in_progress';
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gestureState) =>
          gestureState.dx < -12 &&
          Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.2,
        onPanResponderMove: (_, gestureState) => {
          translateX.setValue(Math.min(gestureState.dx, 0));
        },
        onPanResponderRelease: (_, gestureState) => {
          if (gestureState.dx < -80) {
            onReturnToPending(task.id);
          }
          Animated.spring(translateX, {
            toValue: 0,
            useNativeDriver: true,
          }).start();
        },
        onPanResponderTerminate: () => {
          Animated.spring(translateX, {
            toValue: 0,
            useNativeDriver: true,
          }).start();
        },
      }),
    [onReturnToPending, task.id, translateX],
  );

  const badgeLabel = task.completed
    ? 'Completada'
    : isInProgress
      ? 'En proceso'
      : hasSchedule
        ? 'Agendada'
        : 'Sin espacio';

  return (
    <View style={styles.taskSwipeContainer}>
      <View style={styles.swipeAction}>
        <Text style={styles.swipeActionText}>Hacer otro día</Text>
      </View>
      <Animated.View
        {...panResponder.panHandlers}
        style={[
          styles.taskCard,
          task.completed && styles.taskCardCompleted,
          isInProgress && styles.taskCardInProgress,
          !task.completed && !isInProgress && !hasSchedule && styles.taskCardUnscheduled,
          { transform: [{ translateX }] },
        ]}
      >
        <Text style={styles.taskIndex}>{String(index + 1).padStart(2, '0')}</Text>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: task.completed }}
          accessibilityLabel={`Marcar ${task.title} como completada`}
          onPress={() => onToggleCompleted(task.id)}
          style={({ pressed }) => [
            styles.checkbox,
            task.completed && styles.checkboxChecked,
            pressed && styles.checkboxPressed,
          ]}
        >
          {task.completed ? <Text style={styles.checkboxMark}>✓</Text> : null}
        </Pressable>
        <View style={styles.taskDetails}>
          <View style={styles.taskTitleRow}>
            <Text
              style={[
                styles.taskTitle,
                task.completed && styles.taskTitleCompleted,
              ]}
            >
              {task.title}
            </Text>
            <View
              style={[
                styles.taskStateBadge,
                task.completed
                  ? styles.stateBadgeCompleted
                  : isInProgress
                    ? styles.stateBadgeInProgress
                    : hasSchedule
                      ? styles.stateBadgeScheduled
                      : styles.stateBadgeUnscheduled,
              ]}
            >
              <Text
                style={[
                  styles.taskStateText,
                  task.completed
                    ? styles.stateTextCompleted
                    : isInProgress
                      ? styles.stateTextInProgress
                      : hasSchedule
                        ? styles.stateTextScheduled
                        : styles.stateTextUnscheduled,
                ]}
              >
                {badgeLabel}
              </Text>
            </View>
          </View>
          <Text
            style={[
              styles.taskTime,
              !hasSchedule && !task.completed && !isInProgress && styles.taskTimeUnscheduled,
            ]}
          >
            {hasSchedule
              ? `${task.startTime}–${task.endTime}`
              : 'Sin espacio disponible'}
            {'  ·  '}
            {task.durationMinutes} min
            {isInProgress && task.startedAt
              ? `  ·  Conteo desde ${formatStartedTime(task.startedAt)}`
              : ''}
          </Text>
          <View style={styles.cardActionsRow}>
            {!task.completed && !isInProgress ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Iniciar conteo de ${task.title}`}
                onPress={() => onStartCountdown(task.id)}
                style={({ pressed }) => [
                  styles.startCountdownButton,
                  pressed && styles.startCountdownButtonPressed,
                ]}
              >
                <Text style={styles.startCountdownButtonText}>Iniciar conteo</Text>
              </Pressable>
            ) : null}
            {!task.completed ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Posponer alerta de ${task.title}`}
                onPress={() => onPostponeAlert(task.id)}
                style={({ pressed }) => [
                  styles.snoozeAlertButton,
                  pressed && styles.snoozeAlertButtonPressed,
                ]}
              >
                <Text style={styles.snoozeAlertButtonText}>Posponer 10m</Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Hacer otro día la tarea ${task.title}`}
              onPress={() => onReturnToPending(task.id)}
              style={({ pressed }) => [
                styles.returnTaskButton,
                pressed && styles.returnTaskButtonPressed,
              ]}
            >
              <Text style={styles.returnTaskButtonText}>Hacer otro día</Text>
            </Pressable>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

function formatStartedTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
    marginTop: 18,
  },
  sectionTitle: {
    color: '#202820',
    fontSize: 18,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  sectionCaption: {
    color: '#68756A',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 3,
    textTransform: 'capitalize',
  },
  countPill: {
    backgroundColor: '#E8EDE4',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  countPillText: {
    color: '#35563F',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  actionsCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E1E3DA',
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
    padding: 12,
  },
  organizeButton: {
    alignItems: 'center',
    backgroundColor: '#D96543',
    borderRadius: 9,
    justifyContent: 'center',
    marginBottom: 8,
    minHeight: 46,
  },
  organizeButtonDisabled: {
    backgroundColor: '#C8C8BE',
  },
  organizeButtonPressed: {
    backgroundColor: '#BA5033',
  },
  organizeButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  reorganizeButton: {
    alignItems: 'center',
    backgroundColor: '#E8EDE4',
    borderColor: '#CDD8CC',
    borderRadius: 9,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 44,
  },
  reorganizeButtonDisabled: {
    backgroundColor: '#F1F2EC',
    borderColor: '#E1E3DA',
  },
  reorganizeButtonPressed: {
    backgroundColor: '#DCE9DB',
  },
  reorganizeButtonText: {
    color: '#35563F',
    fontSize: 14,
    fontWeight: '700',
  },
  reorganizeButtonTextDisabled: {
    color: '#92968C',
  },
  messageBanner: {
    backgroundColor: '#E8EDE4',
    borderRadius: 8,
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  calendarSyncCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E1E3DA',
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
    minHeight: 62,
    paddingHorizontal: 14,
  },
  calendarSyncDetails: {
    flex: 1,
    paddingRight: 8,
  },
  calendarSyncTitle: {
    color: '#293129',
    fontSize: 14,
    fontWeight: '700',
  },
  calendarSyncCaption: {
    color: '#68756A',
    fontSize: 12,
    marginTop: 4,
  },
  refreshCalendarButton: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    marginBottom: 8,
    minHeight: 36,
    paddingHorizontal: 4,
  },
  refreshCalendarPressed: {
    opacity: 0.65,
  },
  refreshCalendarDisabled: {
    opacity: 0.5,
  },
  refreshCalendarText: {
    color: '#35563F',
    fontSize: 12,
    fontWeight: '700',
  },
  calendarSyncError: {
    color: '#9A382A',
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 8,
    marginTop: 4,
  },
  reminderLoadingCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E1E3DA',
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    marginBottom: 8,
    minHeight: 62,
    paddingHorizontal: 14,
  },
  organizeMessage: {
    color: '#35563F',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 18,
  },
  modalBackdrop: {
    alignItems: 'center',
    backgroundColor: 'rgba(24, 32, 25, 0.45)',
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  extensionPanel: {
    backgroundColor: '#F6F5EF',
    borderRadius: 16,
    maxHeight: '85%',
    padding: 20,
    width: '100%',
  },
  panelTitle: {
    color: '#202820',
    fontSize: 20,
    fontWeight: '700',
  },
  panelDescription: {
    color: '#70766D',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
  },
  taskOptions: {
    marginTop: 14,
    maxHeight: 240,
  },
  taskOption: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E0E0D7',
    borderRadius: 9,
    borderWidth: 1,
    flexDirection: 'row',
    marginBottom: 8,
    minHeight: 60,
    paddingHorizontal: 12,
  },
  taskOptionSelected: {
    backgroundColor: '#E8EDE4',
    borderColor: '#507056',
  },
  taskOptionText: {
    flex: 1,
    paddingVertical: 9,
  },
  taskOptionTitle: {
    color: '#293129',
    fontSize: 14,
    fontWeight: '600',
  },
  taskOptionCaption: {
    color: '#68756A',
    fontSize: 11,
    marginTop: 3,
  },
  radio: {
    borderColor: '#92968C',
    borderRadius: 10,
    borderWidth: 2,
    height: 20,
    marginLeft: 10,
    width: 20,
  },
  radioSelected: {
    backgroundColor: '#507056',
    borderColor: '#507056',
  },
  inputLabel: {
    color: '#293129',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 8,
  },
  minutesInput: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E0E0D7',
    borderRadius: 8,
    borderWidth: 1,
    color: '#202820',
    fontSize: 16,
    marginTop: 7,
    minHeight: 46,
    paddingHorizontal: 12,
  },
  extensionError: {
    color: '#AC3F2D',
    fontSize: 12,
    marginTop: 8,
  },
  panelActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 18,
  },
  cancelPanelButton: {
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    minHeight: 44,
    paddingHorizontal: 12,
  },
  cancelPanelText: {
    color: '#4E5E50',
    fontSize: 13,
    fontWeight: '600',
  },
  confirmExtensionButton: {
    alignItems: 'center',
    backgroundColor: '#D96543',
    borderRadius: 8,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 14,
  },
  confirmExtensionText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  scrollContent: {
    paddingBottom: 112,
  },
  sectionHeaderRow: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  legendRow: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  legendItem: {
    alignItems: 'center',
    flexDirection: 'row',
    marginLeft: 10,
  },
  legendDot: {
    borderRadius: 5,
    height: 10,
    marginRight: 4,
    width: 10,
  },
  legendFixedDot: {
    backgroundColor: '#507056',
  },
  legendCalendarDot: {
    backgroundColor: '#557FA3',
  },
  legendTaskDot: {
    backgroundColor: '#D96543',
  },
  legendText: {
    color: '#68756A',
    fontSize: 11,
    fontWeight: '600',
  },
  timelineTitle: {
    color: '#202820',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 10,
  },
  timelineCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E1E3DA',
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 22,
    paddingHorizontal: 10,
    paddingVertical: 12,
  },
  timeline: {
    height: DAY_HEIGHT,
    position: 'relative',
  },
  hourRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    height: HOUR_HEIGHT,
    left: 0,
    position: 'absolute',
    right: 0,
  },
  hourLabel: {
    color: '#68756A',
    fontSize: 11,
    fontVariant: ['tabular-nums'],
    paddingTop: 0,
    width: 52,
  },
  hourLine: {
    borderTopColor: '#E1E3DA',
    borderTopWidth: 1,
    flex: 1,
    marginTop: 7,
  },
  scheduleBlock: {
    borderRadius: 6,
    justifyContent: 'center',
    left: 58,
    overflow: 'hidden',
    paddingHorizontal: 7,
    position: 'absolute',
    right: 2,
  },
  fixedBlock: {
    backgroundColor: '#DCE9DB',
    borderLeftColor: '#507056',
    borderLeftWidth: 3,
  },
  calendarBlock: {
    backgroundColor: '#DDE8F2',
    borderLeftColor: '#557FA3',
    borderLeftWidth: 3,
  },
  calendarBlockLayer: {
    zIndex: 1,
  },
  taskBlock: {
    backgroundColor: '#F8DED4',
    borderLeftColor: '#D96543',
    borderLeftWidth: 3,
    zIndex: 1,
  },
  blockTitle: {
    color: '#35563F',
    fontSize: 11,
    fontWeight: '700',
  },
  taskBlockTitle: {
    color: '#8E3D2B',
  },
  calendarBlockTitle: {
    color: '#31516B',
  },
  blockTime: {
    color: '#507056',
    fontSize: 10,
  },
  taskBlockTime: {
    color: '#AC4F37',
  },
  calendarBlockTime: {
    color: '#557FA3',
  },
  calendarEventsSection: {
    marginBottom: 20,
  },
  calendarEmptyMessage: {
    color: '#68756A',
    fontSize: 13,
    lineHeight: 20,
    paddingVertical: 8,
  },
  calendarEventRow: {
    alignItems: 'center',
    backgroundColor: '#F3F7FA',
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
    minHeight: 42,
    paddingHorizontal: 10,
  },
  calendarEventTitle: {
    color: '#31516B',
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    paddingRight: 8,
  },
  calendarEventTime: {
    color: '#557FA3',
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  taskHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  captionPill: {
    backgroundColor: '#E9E8E1',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  captionPillText: {
    color: '#68756A',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  taskCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E1E3DA',
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    minHeight: 62,
    paddingHorizontal: 14,
    width: '100%',
  },
  taskCardCompleted: {
    backgroundColor: '#F3F5F1',
    borderColor: '#DFE3DC',
  },
  taskCardInProgress: {
    backgroundColor: '#F6FAF6',
    borderColor: '#8BA98D',
  },
  taskCardUnscheduled: {
    borderColor: '#ECC4B7',
  },
  taskSwipeContainer: {
    borderRadius: 10,
    marginBottom: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  swipeAction: {
    alignItems: 'flex-end',
    backgroundColor: '#DCE9DB',
    bottom: 0,
    justifyContent: 'center',
    paddingHorizontal: 16,
    position: 'absolute',
    right: 0,
    top: 0,
    width: 150,
  },
  swipeActionText: {
    color: '#35563F',
    fontSize: 12,
    fontWeight: '700',
  },
  taskIndex: {
    color: '#92968C',
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    width: 32,
  },
  checkbox: {
    alignItems: 'center',
    borderColor: '#D96543',
    borderRadius: 6,
    borderWidth: 2,
    height: 22,
    justifyContent: 'center',
    marginRight: 12,
    width: 22,
  },
  checkboxChecked: {
    backgroundColor: '#35563F',
    borderColor: '#35563F',
  },
  checkboxMark: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 15,
  },
  checkboxPressed: {
    opacity: 0.7,
  },
  taskDetails: {
    flex: 1,
    paddingVertical: 10,
  },
  taskTitleRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  taskTitle: {
    color: '#293129',
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    paddingRight: 8,
  },
  taskTitleCompleted: {
    color: '#777B72',
    textDecorationLine: 'line-through',
  },
  taskStateBadge: {
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  stateBadgeScheduled: {
    backgroundColor: '#E8EDE4',
  },
  stateBadgeInProgress: {
    backgroundColor: '#DCE9DB',
  },
  stateBadgeUnscheduled: {
    backgroundColor: '#F8DED4',
  },
  stateBadgeCompleted: {
    backgroundColor: '#DCE9DB',
  },
  taskStateText: {
    fontSize: 10,
    fontWeight: '700',
  },
  stateTextScheduled: {
    color: '#35563F',
  },
  stateTextInProgress: {
    color: '#274932',
  },
  stateTextUnscheduled: {
    color: '#9A382A',
  },
  stateTextCompleted: {
    color: '#507056',
  },
  taskTime: {
    color: '#68756A',
    fontSize: 11,
    marginTop: 4,
  },
  taskTimeUnscheduled: {
    color: '#9A382A',
    fontWeight: '600',
  },
  cardActionsRow: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  startCountdownButton: {
    backgroundColor: '#35563F',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  startCountdownButtonPressed: {
    backgroundColor: '#274230',
  },
  startCountdownButtonText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  snoozeAlertButton: {
    backgroundColor: '#F8DED4',
    borderColor: '#E5B7A6',
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  snoozeAlertButtonPressed: {
    backgroundColor: '#F2CBB8',
  },
  snoozeAlertButtonText: {
    color: '#9A382A',
    fontSize: 11,
    fontWeight: '700',
  },
  returnTaskButton: {
    alignSelf: 'flex-start',
    backgroundColor: '#E8EDE4',
    borderColor: '#CDD8CC',
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  returnTaskButtonPressed: {
    backgroundColor: '#DCE9DB',
  },
  returnTaskButtonText: {
    color: '#35563F',
    fontSize: 11,
    fontWeight: '700',
  },
  sectionDivider: {
    backgroundColor: '#E1E3DA',
    height: 1,
    marginBottom: 18,
    marginTop: 14,
  },
  emptyState: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E9E8E1',
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
    paddingHorizontal: 24,
    paddingVertical: 28,
  },
  emptyTitle: {
    color: '#273329',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 7,
  },
  emptyMessage: {
    color: '#777B72',
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
  },
});