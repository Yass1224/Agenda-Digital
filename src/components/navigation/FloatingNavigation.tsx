import { Pressable, StyleSheet, Text, View } from 'react-native';

export type AgendaSection = 'pending' | 'today';

type FloatingNavigationProps = {
  activeSection: AgendaSection;
  pendingCount: number;
  todayCount: number;
  onSelect: (section: AgendaSection) => void;
};

export function FloatingNavigation({
  activeSection,
  pendingCount,
  todayCount,
  onSelect,
}: FloatingNavigationProps) {
  const sections = [
    { id: 'pending', label: 'Pendientes', count: pendingCount },
    { id: 'today', label: 'Agenda de hoy', count: todayCount },
  ] as const;

  return (
    <View accessibilityRole="tablist" style={styles.bar}>
      {sections.map((section) => {
        const isSelected = activeSection === section.id;
        const taskLabel = section.count === 1 ? 'tarea' : 'tareas';

        return (
          <Pressable
            accessibilityLabel={`${section.label}, ${section.count} ${taskLabel}`}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            key={section.id}
            onPress={() => onSelect(section.id)}
            style={({ pressed }) => [
              styles.button,
              isSelected && styles.buttonSelected,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={[styles.label, isSelected && styles.labelSelected]}>
              {section.label}
            </Text>
            <View style={[styles.countBadge, isSelected && styles.countBadgeSelected]}>
              <Text style={[styles.count, isSelected && styles.countSelected]}>
                {section.count}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E1E3DA',
    borderRadius: 24,
    borderWidth: 1,
    bottom: 12,
    elevation: 10,
    flexDirection: 'row',
    left: 0,
    padding: 6,
    position: 'absolute',
    right: 0,
    shadowColor: '#202820',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    zIndex: 10,
  },
  button: {
    alignItems: 'center',
    borderRadius: 18,
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    minHeight: 50,
    paddingHorizontal: 8,
  },
  buttonSelected: {
    backgroundColor: '#E8EDE4',
  },
  buttonPressed: {
    opacity: 0.75,
  },
  label: {
    color: '#68756A',
    fontSize: 13,
    fontWeight: '600',
  },
  labelSelected: {
    color: '#35563F',
    fontWeight: '700',
  },
  countBadge: {
    alignItems: 'center',
    backgroundColor: '#F1F2EC',
    borderRadius: 10,
    justifyContent: 'center',
    marginLeft: 7,
    minWidth: 22,
    paddingHorizontal: 5,
    paddingVertical: 3,
  },
  countBadgeSelected: {
    backgroundColor: '#FFFFFF',
  },
  count: {
    color: '#68756A',
    fontSize: 10,
    fontVariant: ['tabular-nums'],
    fontWeight: '700',
  },
  countSelected: {
    color: '#35563F',
  },
});
