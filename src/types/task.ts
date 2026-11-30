export type TaskStatus = 'pending' | 'in_progress' | 'completed';

export type Task = {
  id: number;
  title: string;
  durationMinutes: number;
  completed: boolean;
  status?: TaskStatus;
  startedAt?: string;
  scheduledDate?: string;
  startTime?: string;
  endTime?: string;
};