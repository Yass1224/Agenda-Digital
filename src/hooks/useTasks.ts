import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AvailabilityProfile } from '../types/availabilityProfile';
import type { Task } from '../types/task';
import { loadTasks, saveTasks } from '../services/taskStorage';
import {
  organizeTasks,
  reorganizeTasks,
  timeToMinutes,
  type CalendarScheduleBlock,
} from '../utils/daySchedule';
import { createRequestId, logEvent, measureAsync } from '../utils/logger';

export function useTasks(userId: string) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [syncError, setSyncError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [hasLoaded, setHasLoaded] = useState(false);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const todayDate = getLocalDateKey(new Date());

  useEffect(() => {
    let isActive = true;
    const reqId = createRequestId('tasks_load');

    measureAsync({
      msg: 'tareas_cargadas',
      requestId: reqId,
      data: { userId, date: todayDate },
      run: () => loadTasks(userId),
    })
      .then((savedTasks) => {
        if (isActive) {
          setTasks(savedTasks);
          setHasLoaded(true);
        }
      })
      .catch((error: unknown) => {
        if (isActive) setLoadError(getErrorMessage(error));
      })
      .finally(() => {
        if (isActive) setIsLoading(false);
      });

    return () => {
      isActive = false;
    };
  }, [userId, loadAttempt, todayDate]);

  useEffect(() => {
    if (!hasLoaded) return;
    let isActive = true;
    const tasksToSave = tasks;
    const reqId = createRequestId('tasks_save');

    saveQueue.current = saveQueue.current
      .then(() =>
        measureAsync({
          msg: 'tareas_sincronizadas',
          requestId: reqId,
          data: { userId, totalTasks: tasksToSave.length },
          run: () => saveTasks(userId, tasksToSave),
        }),
      )
      .then(() => {
        if (isActive) setSyncError('');
      })
      .catch((error: unknown) => {
        if (isActive) setSyncError(getErrorMessage(error));
      });

    return () => {
      isActive = false;
    };
  }, [hasLoaded, tasks, userId]);

  const pendingTasks = useMemo(
    () => tasks.filter((task) => !task.completed && task.scheduledDate !== todayDate),
    [tasks, todayDate],
  );
  const todayTasks = useMemo(
    () => tasks.filter((task) => !task.completed && task.scheduledDate === todayDate),
    [tasks, todayDate],
  );
  const completedTasks = useMemo(
    () => tasks.filter((task) => task.completed),
    [tasks],
  );

  function addTask(title: string, duration: string) {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      logEvent({
        level: 'warn',
        msg: 'tarea_creacion_omitida_titulo_vacio',
        data: { userId },
      });
      return;
    }

    const requestedDuration = Number.parseInt(duration, 10);
    const durationMinutes = requestedDuration > 0 ? requestedDuration : 30;
    const reqId = createRequestId('task_add');

    setTasks((currentTasks) => {
      const id = currentTasks.reduce(
        (nextId, task) => Math.max(nextId, task.id + 1),
        Date.now(),
      );
      logEvent({
        level: 'info',
        msg: 'tarea_creada',
        requestId: reqId,
        data: {
          userId,
          taskId: id,
          durationMinutes,
          usedDefaultDuration: !(requestedDuration > 0),
        },
      });
      return [
        ...currentTasks,
        {
          id,
          title: trimmedTitle,
          durationMinutes,
          completed: false,
          status: 'pending',
        },
      ];
    });
  }

  function moveTaskToToday(taskId: number) {
    const reqId = createRequestId('task_move_today');
    setTasks((currentTasks) =>
      currentTasks.map((task) => {
        if (task.id !== taskId) return task;
        logEvent({
          level: 'info',
          msg: 'tarea_movida_a_hoy',
          requestId: reqId,
          data: { userId, taskId, scheduledDate: todayDate },
        });
        return {
          ...task,
          scheduledDate: todayDate,
          status: task.completed ? 'completed' : (task.status ?? 'pending'),
        };
      }),
    );
  }

  function returnTaskToPending(taskId: number) {
    const reqId = createRequestId('task_return_pending');
    setTasks((currentTasks) =>
      currentTasks.map((task) => {
        if (task.id !== taskId) return task;
        logEvent({
          level: 'info',
          msg: 'tarea_devuelta_a_pendientes',
          requestId: reqId,
          data: { userId, taskId },
        });
        return {
          ...task,
          scheduledDate: undefined,
          startTime: undefined,
          endTime: undefined,
          status: 'pending',
          startedAt: undefined,
        };
      }),
    );
  }

  function toggleTaskCompleted(taskId: number) {
    const reqId = createRequestId('task_toggle_completed');
    setTasks((currentTasks) =>
      currentTasks.map((task) => {
        if (task.id !== taskId) return task;
        const nextCompleted = !task.completed;
        logEvent({
          level: 'info',
          msg: nextCompleted ? 'tarea_completada' : 'tarea_reabierta',
          requestId: reqId,
          data: { userId, taskId, completed: nextCompleted },
        });
        return {
          ...task,
          completed: nextCompleted,
          status: nextCompleted ? 'completed' : 'pending',
          startedAt: nextCompleted ? undefined : task.startedAt,
        };
      }),
    );
  }

  const startTaskCountdown = useCallback((taskId: number) => {
    const startedAt = new Date().toISOString();
    const reqId = createRequestId('task_start');
    setTasks((currentTasks) =>
      currentTasks.map((task) => {
        if (task.id !== taskId) return task;
        logEvent({
          level: 'info',
          msg: 'tarea_iniciada',
          requestId: reqId,
          data: { userId, taskId, startedAt: task.startedAt ?? startedAt },
        });
        return {
          ...task,
          completed: false,
          status: 'in_progress',
          startedAt: task.startedAt ?? startedAt,
        };
      }),
    );
  }, [userId]);

  const postponeTask = useCallback((taskId: number, snoozeMinutes = 10) => {
    const reqId = createRequestId('task_postpone');
    setTasks((currentTasks) =>
      currentTasks.map((task) => {
        if (task.id !== taskId) return task;
        const nextStartTime = task.startTime
          ? addMinutesToTimeString(task.startTime, snoozeMinutes)
          : task.startTime;
        const nextEndTime = task.endTime
          ? addMinutesToTimeString(task.endTime, snoozeMinutes)
          : task.endTime;
        logEvent({
          level: 'info',
          msg: 'tarea_pospuesta',
          requestId: reqId,
          data: { userId, taskId, snoozeMinutes, nextStartTime, nextEndTime },
        });
        return {
          ...task,
          completed: false,
          status: 'pending',
          startedAt: undefined,
          startTime: nextStartTime,
          endTime: nextEndTime,
        };
      }),
    );
  }, [userId]);

  function organizeToday(
    profile: AvailabilityProfile,
    calendarBlocks: CalendarScheduleBlock[] = [],
  ) {
    const reqId = createRequestId('agenda_organize');
    const startedAt = Date.now();
    const result = organizeTasks(todayTasks, profile, calendarBlocks);
    const duration = Date.now() - startedAt;
    const scheduledTasksById = new Map(result.tasks.map((task) => [task.id, task]));
    setTasks((currentTasks) =>
      currentTasks.map((task) => scheduledTasksById.get(task.id) ?? task),
    );

    logEvent({
      level: result.unscheduledCount > 0 ? 'warn' : 'info',
      msg: result.unscheduledCount > 0 ? 'agenda_organizada_con_huecos_faltantes' : 'agenda_organizada',
      requestId: reqId,
      duracion_ms: duration,
      data: {
        userId,
        totalTodayTasks: todayTasks.length,
        unscheduledCount: result.unscheduledCount,
        calendarBlocksCount: calendarBlocks.length,
      },
    });

    return result.unscheduledCount;
  }

  function extendTodayTask(
    taskId: number,
    additionalMinutes: number,
    profile: AvailabilityProfile,
    calendarBlocks: CalendarScheduleBlock[] = [],
  ) {
    const reqId = createRequestId('task_extend');
    const startedAt = Date.now();
    const now = new Date();
    const currentMinute = now.getHours() * 60 + now.getMinutes();
    const orderedTasks = todayTasks
      .map((task, index) => ({ task, index }))
      .sort((first, second) => {
        const firstStart = first.task.startTime
          ? timeToMinutes(first.task.startTime)
          : Number.POSITIVE_INFINITY;
        const secondStart = second.task.startTime
          ? timeToMinutes(second.task.startTime)
          : Number.POSITIVE_INFINITY;
        return firstStart - secondStart || first.index - second.index;
      })
      .map(({ task }) => task);
    const selectedIndex = orderedTasks.findIndex((task) => task.id === taskId);
    if (selectedIndex === -1) {
      logEvent({
        level: 'warn',
        msg: 'tarea_ampliacion_no_encontrada',
        requestId: reqId,
        data: { userId, taskId, additionalMinutes },
      });
      return 0;
    }

    const selectedTask = orderedTasks[selectedIndex];
    const plannedStart = selectedTask.startTime
      ? timeToMinutes(selectedTask.startTime)
      : currentMinute;
    const startMinute = Math.max(plannedStart, currentMinute);
    const tasksToReschedule = orderedTasks.slice(selectedIndex).map((task) =>
      task.id === taskId
        ? { ...task, durationMinutes: task.durationMinutes + additionalMinutes }
        : task,
    );
    const result = reorganizeTasks(tasksToReschedule, profile, startMinute, calendarBlocks);
    const duration = Date.now() - startedAt;
    const scheduledTasksById = new Map(result.tasks.map((task) => [task.id, task]));
    setTasks((currentTasks) =>
      currentTasks.map((task) => {
        const rescheduledTask = scheduledTasksById.get(task.id);
        if (rescheduledTask) return rescheduledTask;
        if (task.id === taskId) {
          return { ...task, durationMinutes: task.durationMinutes + additionalMinutes };
        }
        return task;
      }),
    );

    logEvent({
      level: result.unscheduledCount > 0 ? 'warn' : 'info',
      msg: 'tarea_ampliada_y_reajustada',
      requestId: reqId,
      duracion_ms: duration,
      data: {
        userId,
        taskId,
        additionalMinutes,
        rescheduledCount: tasksToReschedule.length,
        unscheduledCount: result.unscheduledCount,
      },
    });

    return result.unscheduledCount;
  }

  return {
    tasks,
    pendingTasks,
    todayTasks,
    completedTasks,
    isLoading,
    loadError,
    syncError,
    retryLoad: () => {
      logEvent({
        level: 'info',
        msg: 'tareas_reintento_carga',
        data: { userId },
      });
      setIsLoading(true);
      setLoadError('');
      setHasLoaded(false);
      setLoadAttempt((attempt) => attempt + 1);
    },
    addTask,
    moveTaskToToday,
    returnTaskToPending,
    toggleTaskCompleted,
    startTaskCountdown,
    postponeTask,
    organizeToday,
    extendTodayTask,
  };
}

function addMinutesToTimeString(time: string, minutesToAdd: number): string {
  const totalMinutes = timeToMinutes(time) + minutesToAdd;
  const clamped = Math.max(0, Math.min(totalMinutes, 23 * 60 + 59));
  const hours = String(Math.floor(clamped / 60)).padStart(2, '0');
  const mins = String(clamped % 60).padStart(2, '0');
  return `${hours}:${mins}`;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Ocurrió un error inesperado.';
}

function getLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}