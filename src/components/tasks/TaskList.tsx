import { FlatList, StyleSheet, Text, View } from 'react-native';
import type { Task } from '../../types/task';
import { TaskItem } from './TaskItem';

type TaskListProps = {
  tasks: Task[];
  completedTasks: Task[];
  onMoveToToday: (taskId: number) => void;
};

export function TaskList({
  tasks,
  completedTasks,
  onMoveToToday,
}: TaskListProps) {
  return (
    <>
      <View style={styles.listHeading}>
        <Text style={styles.sectionTitle}>Lista general</Text>
        <View style={styles.captionPill}>
          <Text style={styles.sectionCaption}>EN ORDEN DE CAPTURA</Text>
        </View>
      </View>
      <FlatList
        data={tasks}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={tasks.length === 0 ? styles.emptyList : styles.taskList}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <View style={styles.emptyMark}>
              <Text style={styles.emptyMarkText}>+</Text>
            </View>
            <Text style={styles.emptyTitle}>Tu lista empieza aquí</Text>
            <Text style={styles.emptyMessage}>
              Escribe una tarea arriba y guárdala para añadirla a tus pendientes.
            </Text>
          </View>
        }
        ListFooterComponent={
          <View style={styles.completedSection}>
            <View style={styles.sectionDivider} />
            <View style={styles.completedHeading}>
              <Text style={styles.sectionTitle}>Tareas completadas</Text>
              <View style={styles.countPill}>
                <Text style={styles.countPillText}>
                  {completedTasks.length} {completedTasks.length === 1 ? 'TAREA' : 'TAREAS'}
                </Text>
              </View>
            </View>
            {completedTasks.length === 0 ? (
              <View style={styles.completedEmptyCard}>
                <Text style={styles.completedEmptyMessage}>
                  Las tareas que marques como completadas aparecerán aquí.
                </Text>
              </View>
            ) : (
              completedTasks.map((task, index) => (
                <TaskItem
                  index={index}
                  key={task.id}
                  task={task}
                />
              ))
            )}
          </View>
        }
        renderItem={({ item, index }) => (
          <TaskItem
            index={index}
            onMoveToToday={onMoveToToday}
            task={item}
          />
        )}
      />
    </>
  );
}

const styles = StyleSheet.create({
  listHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
    marginTop: 24,
  },
  sectionTitle: {
    color: '#202820',
    fontSize: 18,
    fontWeight: '700',
  },
  captionPill: {
    backgroundColor: '#E9E8E1',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  sectionCaption: {
    color: '#68756A',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  taskList: {
    paddingBottom: 112,
  },
  completedSection: {
    paddingBottom: 28,
  },
  sectionDivider: {
    backgroundColor: '#E1E3DA',
    height: 1,
    marginTop: 12,
  },
  completedHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
    marginTop: 18,
  },
  countPill: {
    backgroundColor: '#DCE9DB',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  countPillText: {
    color: '#35563F',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  completedEmptyCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E9E8E1',
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  completedEmptyMessage: {
    color: '#777B72',
    fontSize: 13,
    lineHeight: 20,
  },
  emptyList: {
    flexGrow: 1,
    paddingBottom: 112,
  },
  emptyState: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E9E8E1',
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    marginTop: 4,
    paddingBottom: 44,
    paddingHorizontal: 24,
    paddingTop: 44,
  },
  emptyMark: {
    alignItems: 'center',
    backgroundColor: '#E8EDE4',
    borderRadius: 28,
    height: 56,
    justifyContent: 'center',
    marginBottom: 18,
    width: 56,
  },
  emptyMarkText: {
    color: '#507056',
    fontSize: 30,
    fontWeight: '300',
    lineHeight: 34,
  },
  emptyTitle: {
    color: '#273329',
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 8,
  },
  emptyMessage: {
    color: '#777B72',
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
});