import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Task } from '../../types/task';

type TaskItemProps = {
  index: number;
  task: Task;
  onMoveToToday?: (taskId: number) => void;
};

export function TaskItem({
  index,
  task,
  onMoveToToday,
}: TaskItemProps) {
  const isScheduledToday = Boolean(task.scheduledDate || task.startTime);
  const statusLabel = task.completed
    ? 'Completada'
    : isScheduledToday
      ? 'En agenda'
      : 'Pendiente';

  return (
    <View
      style={[
        styles.taskCard,
        task.completed && styles.taskCardCompleted,
      ]}
    >
      <View style={styles.taskRow}>
        <Text style={styles.taskIndex}>{String(index + 1).padStart(2, '0')}</Text>
        <View style={styles.taskContent}>
          <Text
            style={[
              styles.taskTitle,
              task.completed && styles.taskTitleCompleted,
            ]}
          >
            {task.title}
          </Text>
          <View style={styles.metaRow}>
            <View
              style={[
                styles.statusBadge,
                task.completed
                  ? styles.statusCompleted
                  : isScheduledToday
                    ? styles.statusScheduled
                    : styles.statusPending,
              ]}
            >
              <Text
                style={[
                  styles.statusText,
                  task.completed
                    ? styles.statusCompletedText
                    : isScheduledToday
                      ? styles.statusScheduledText
                      : styles.statusPendingText,
                ]}
              >
                {statusLabel}
              </Text>
            </View>
            <Text style={styles.taskDuration}>{task.durationMinutes} min</Text>
          </View>
        </View>
      </View>
      {onMoveToToday ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Mover ${task.title} a hoy`}
          onPress={() => onMoveToToday(task.id)}
          style={({ pressed }) => [
            styles.moveButton,
            pressed && styles.moveButtonPressed,
          ]}
        >
          <Text style={styles.moveButtonText}>Mover a hoy</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  taskCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E1E3DA',
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
    paddingHorizontal: 14,
    paddingTop: 4,
  },
  taskCardCompleted: {
    backgroundColor: '#F3F5F1',
    borderColor: '#DFE3DC',
  },
  taskRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    minHeight: 64,
    paddingTop: 10,
  },
  taskIndex: {
    color: '#92968C',
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    paddingTop: 2,
    width: 34,
  },
  taskContent: {
    flex: 1,
    paddingBottom: 10,
  },
  taskTitle: {
    color: '#293129',
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 22,
  },
  taskTitleCompleted: {
    color: '#777B72',
    fontWeight: '500',
    textDecorationLine: 'line-through',
  },
  metaRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  statusBadge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusPending: {
    backgroundColor: '#E8EDE4',
  },
  statusScheduled: {
    backgroundColor: '#F8DED4',
  },
  statusCompleted: {
    backgroundColor: '#DCE9DB',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusPendingText: {
    color: '#35563F',
  },
  statusScheduledText: {
    color: '#9A382A',
  },
  statusCompletedText: {
    color: '#507056',
  },
  taskDuration: {
    color: '#68756A',
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
    marginLeft: 8,
  },
  moveButton: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#E8EDE4',
    borderColor: '#CDD8CC',
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    marginBottom: 12,
    marginLeft: 34,
    minHeight: 38,
    paddingHorizontal: 14,
  },
  moveButtonPressed: {
    backgroundColor: '#DCE9DB',
  },
  moveButtonText: {
    color: '#35563F',
    fontSize: 13,
    fontWeight: '700',
  },
});