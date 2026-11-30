import type { Task, TaskStatus } from '../types/task';
import { getSupabaseClient } from './supabase';

export async function loadTasks(userId: string): Promise<Task[]> {
  const { data, error } = await getSupabaseClient()
    .from('tasks')
    .select('id, title, duration_minutes, completed, scheduled_date, start_time, end_time')
    .eq('user_id', userId)
    .order('id');
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error('Las tareas recibidas no tienen un formato válido.');

  return data.map(parseTask);
}

export async function saveTasks(userId: string, tasks: Task[]): Promise<void> {
  if (tasks.length === 0) return;

  const rows = tasks.map((task) => ({
    user_id: userId,
    id: task.id,
    title: task.title,
    duration_minutes: task.durationMinutes,
    completed: task.completed,
    scheduled_date: task.scheduledDate ?? null,
    start_time: task.startTime ?? null,
    end_time: task.endTime ?? null,
  }));
  const { error } = await getSupabaseClient()
    .from('tasks')
    .upsert(rows, { onConflict: 'user_id,id' });
  if (error) throw error;
}

function parseTask(value: unknown): Task {
  if (!isRecord(value)) throw new Error('Una tarea guardada tiene un formato inválido.');
  const id = typeof value.id === 'number' ? value.id : Number(value.id);
  if (
    !Number.isSafeInteger(id) ||
    typeof value.title !== 'string' ||
    typeof value.duration_minutes !== 'number' ||
    typeof value.completed !== 'boolean'
  ) {
    throw new Error('Una tarea guardada tiene un formato inválido.');
  }

  const parsedStatus: TaskStatus = value.completed
    ? 'completed'
    : value.status === 'in_progress' || value.status === 'pending'
      ? value.status
      : 'pending';

  return {
    id,
    title: value.title,
    durationMinutes: value.duration_minutes,
    completed: value.completed,
    status: parsedStatus,
    ...(typeof value.started_at === 'string' && { startedAt: value.started_at }),
    ...(typeof value.scheduled_date === 'string' && { scheduledDate: value.scheduled_date }),
    ...(typeof value.start_time === 'string' && { startTime: value.start_time }),
    ...(typeof value.end_time === 'string' && { endTime: value.end_time }),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}