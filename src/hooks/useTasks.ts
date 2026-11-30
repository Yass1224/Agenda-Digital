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

    loadTasks(userId)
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
  }, [userId, loadAttempt]);

  useEffect(() => {
    if (!hasLoaded) return;
    let isActive = true;
    const tasksToSave = tasks;
    saveQueue.current = saveQueue.current
      .then(() => saveTasks(userId, tasksToSave))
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
    if (!trimmedTitle) return;

    const requestedDuration = Number.parseInt(duration, 10);
    const durationMinutes = requestedDuration > 0 ? requestedDuration : 30;

    setTasks((currentTasks) => {
      const id = currentTasks.reduce(
        (nextId, task) => Math.max(nextId, task.id + 1),
        Date.now(),
      );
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
    setTasks((currentTasks) =>
      currentTasks.map((task) =>
        task.id === taskId
          ? {
              ...task,
              scheduledDate: todayDate,
              status: task.completed ? 'completed' : (task.status ?? 'pending'),
            }
          : task,
      ),
    );
  }

  function returnTaskToPending(taskId: number) {
    setTasks((currentTasks) =>
      currentTasks.map((task) =>
        task.id === taskId
          ? {
              ...task,
              scheduledDate: undefined,
              startTime: undefined,
              endTime: undefined,
              status: 'pending',
              startedAt: undefined,
            }
          : task,
      ),
    );
  }

  function toggleTaskCompleted(taskId: number) {
    setTasks((currentTasks) =>
      currentTasks.map((task) => {
        if (task.id !== taskId) return task;
        const nextCompleted = !task.completed;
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
    setTasks((currentTasks) =>
      currentTasks.map((task) =>
        task.id === taskId
          ? {
              ...task,
              completed: false,
              status: 'in_progress',
              startedAt: task.startedAt ?? startedAt,
            }
          : task,
      ),
    );
  }, []);

  const postponeTask = useCallback((taskId: number, snoozeMinutes = 10) => {
    setTasks((currentTasks) =>
      currentTasks.map((task) => {
        if (task.id !== taskId) return task;
        const nextStartTime = task.startTime
          ? addMinutesToTimeString(task.startTime, snoozeMinutes)
          : task.startTime;
        const nextEndTime = task.endTime
          ? addMinutesToTimeString(task.endTime, snoozeMinutes)
          : task.endTime;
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
  }, []);

  function organizeToday(
    profile: AvailabilityProfile,
    calendarBlocks: CalendarScheduleBlock[] = [],
  ) {
    const result = organizeTasks(todayTasks, profile, calendarBlocks);
    const scheduledTasksById = new Map(result.tasks.map((task) => [task.id, task]));
    setTasks((currentTasks) =>
      currentTasks.map((task) => scheduledTasksById.get(task.id) ?? task),
    );
    return result.unscheduledCount;
  }

  function extendTodayTask(
    taskId: number,
    additionalMinutes: number,
    profile: AvailabilityProfile,
    calendarBlocks: CalendarScheduleBlock[] = [],
  ) {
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
    if (selectedIndex === -1) return 0;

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