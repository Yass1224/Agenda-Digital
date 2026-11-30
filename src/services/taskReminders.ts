import * as Notifications from 'expo-notifications';
import {
  AndroidImportance,
  IosAuthorizationStatus,
  SchedulableTriggerInputTypes,
} from 'expo-notifications';
import { Platform } from 'react-native';
import type { Task } from '../types/task';

const TASK_REMINDER_SOURCE = 'agenda-digital-task-reminder';
const ANDROID_CHANNEL_ID = 'task-reminders';
export const TASK_REMINDER_CATEGORY_ID = 'task-start-alert';
export const TASK_ACTION_START = 'START_TASK_COUNTDOWN';
export const TASK_ACTION_SNOOZE = 'SNOOZE_TASK_ALERT';

export type TaskReminderAction =
  | { type: 'start'; taskId: number }
  | { type: 'snooze'; taskId: number; snoozeMinutes: number };

if (Platform.OS === 'ios' || Platform.OS === 'android') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

let reconciliationQueue: Promise<void> = Promise.resolve();

export async function ensureTaskReminderCategory(): Promise<void> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return;

  await Notifications.setNotificationCategoryAsync(TASK_REMINDER_CATEGORY_ID, [
    {
      identifier: TASK_ACTION_START,
      buttonTitle: 'Iniciar conteo',
      options: {
        opensAppToForeground: true,
      },
    },
    {
      identifier: TASK_ACTION_SNOOZE,
      buttonTitle: 'Posponer 10 min',
      options: {
        opensAppToForeground: false,
      },
    },
  ]);
}

export function requestTaskReminderPermissions(): Promise<boolean> {
  return runOnMobile(async () => {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
        name: 'Recordatorios de actividades',
        importance: AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
      });
    }

    await ensureTaskReminderCategory();

    const permission = await Notifications.getPermissionsAsync();
    if (hasNotificationPermission(permission)) return true;

    const requestedPermission = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: false,
        allowSound: true,
      },
    });
    return hasNotificationPermission(requestedPermission);
  });
}

export function reconcileTaskReminders(
  enabled: boolean,
  tasks: Task[],
  minutesBefore: number,
): Promise<void> {
  const reconciliation = reconciliationQueue.then(
    () => reconcileReminders(enabled, tasks, minutesBefore),
    () => reconcileReminders(enabled, tasks, minutesBefore),
  );
  reconciliationQueue = reconciliation.then(
    () => undefined,
    () => undefined,
  );
  return reconciliation;
}

export async function rescheduleTaskReminderForLater(
  task: Task,
  snoozeMinutes = 10,
): Promise<void> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return;

  await ensureTaskReminderCategory();

  const existing = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    existing
      .filter(
        ({ content }) =>
          content.data?.source === TASK_REMINDER_SOURCE &&
          content.data?.taskId === task.id,
      )
      .map(({ identifier }) => Notifications.cancelScheduledNotificationAsync(identifier)),
  );

  const triggerDate = new Date(Date.now() + snoozeMinutes * 60_000);
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Recordatorio pospuesto',
      body: `${task.title} se reprogramó para dentro de ${snoozeMinutes} minutos.`,
      categoryIdentifier: TASK_REMINDER_CATEGORY_ID,
      data: {
        source: TASK_REMINDER_SOURCE,
        taskId: task.id,
        snoozed: true,
      },
    },
    trigger: {
      type: SchedulableTriggerInputTypes.DATE,
      date: triggerDate,
      channelId: ANDROID_CHANNEL_ID,
    },
  });
}

export function subscribeToTaskReminderResponses(
  onAction: (action: TaskReminderAction) => void,
  defaultSnoozeMinutes = 10,
): () => void {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') {
    return () => undefined;
  }

  void ensureTaskReminderCategory();

  const subscription = Notifications.addNotificationResponseReceivedListener(
    (response) => {
      const data = response.notification.request.content.data;
      if (data?.source !== TASK_REMINDER_SOURCE) return;

      const rawTaskId = data.taskId;
      const taskId =
        typeof rawTaskId === 'number' ? rawTaskId : Number(rawTaskId);
      if (!Number.isFinite(taskId)) return;

      if (response.actionIdentifier === TASK_ACTION_SNOOZE) {
        onAction({
          type: 'snooze',
          taskId,
          snoozeMinutes: defaultSnoozeMinutes,
        });
        return;
      }

      onAction({ type: 'start', taskId });
    },
  );

  return () => {
    subscription.remove();
  };
}

async function reconcileReminders(
  enabled: boolean,
  tasks: Task[],
  minutesBefore: number,
): Promise<void> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') {
    if (enabled) {
      throw new Error('Los recordatorios solo están disponibles en iOS y Android.');
    }
    return;
  }

  const existingNotifications = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    existingNotifications
      .filter(
        ({ content }) => content.data?.source === TASK_REMINDER_SOURCE,
      )
      .map(({ identifier }) => Notifications.cancelScheduledNotificationAsync(identifier)),
  );

  if (!enabled) return;

  const permission = await Notifications.getPermissionsAsync();
  if (!hasNotificationPermission(permission)) {
    throw new Error(
      'No hay permiso para mostrar notificaciones. Revisa los permisos de Agenda Digital en la configuración del teléfono.',
    );
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      name: 'Recordatorios de actividades',
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
    });
  }

  await ensureTaskReminderCategory();

  const now = Date.now();
  for (const task of tasks) {
    if (task.completed || task.status === 'in_progress') continue;
    const startDate = getTaskStartDate(task);
    if (!startDate) continue;

    const triggerDate = new Date(startDate.getTime() - minutesBefore * 60_000);
    if (triggerDate.getTime() <= now) continue;

    const minuteLabel = minutesBefore === 1 ? 'minuto' : 'minutos';
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Actividad próxima',
        body: `${task.title} comienza en ${minutesBefore} ${minuteLabel}.`,
        categoryIdentifier: TASK_REMINDER_CATEGORY_ID,
        data: {
          source: TASK_REMINDER_SOURCE,
          taskId: task.id,
        },
      },
      trigger: {
        type: SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        channelId: ANDROID_CHANNEL_ID,
      },
    });
  }
}

function getTaskStartDate(task: Task): Date | null {
  if (!task.scheduledDate || !task.startTime) return null;

  const dateParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(task.scheduledDate);
  const timeParts = /^(\d{2}):(\d{2})$/.exec(task.startTime);
  if (!dateParts || !timeParts) {
    throw new Error(`No se pudo interpretar el horario de la tarea "${task.title}".`);
  }

  const year = Number(dateParts[1]);
  const month = Number(dateParts[2]);
  const day = Number(dateParts[3]);
  const hour = Number(timeParts[1]);
  const minute = Number(timeParts[2]);
  const startDate = new Date(year, month - 1, day, hour, minute);

  if (
    startDate.getFullYear() !== year ||
    startDate.getMonth() !== month - 1 ||
    startDate.getDate() !== day ||
    startDate.getHours() !== hour ||
    startDate.getMinutes() !== minute
  ) {
    throw new Error(`El horario de la tarea "${task.title}" no es válido.`);
  }

  return startDate;
}

function hasNotificationPermission(
  permission: Notifications.NotificationPermissionsStatus,
): boolean {
  return permission.granted ||
    permission.ios?.status === IosAuthorizationStatus.PROVISIONAL ||
    permission.ios?.status === IosAuthorizationStatus.EPHEMERAL;
}

function runOnMobile<T>(operation: () => Promise<T>): Promise<T> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') {
    return Promise.reject(
      new Error('Los recordatorios solo están disponibles en iOS y Android.'),
    );
  }
  return operation();
}