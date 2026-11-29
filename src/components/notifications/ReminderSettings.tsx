import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { ReminderTiming } from '../../hooks/useTaskReminders';

type ReminderSettingsProps = {
  enabled: boolean;
  timing: ReminderTiming;
  customMinutes: number;
  isSaving: boolean;
  error: string;
  onEnabledChange: (enabled: boolean) => void;
  onSaveTiming: (timing: ReminderTiming, customMinutes: number) => Promise<boolean>;
};

export function ReminderSettings({
  enabled,
  timing,
  customMinutes,
  isSaving,
  error,
  onEnabledChange,
  onSaveTiming,
}: ReminderSettingsProps) {
  const [selectedTiming, setSelectedTiming] = useState(timing);
  const [customMinutesDraft, setCustomMinutesDraft] = useState(String(customMinutes));
  const [validationError, setValidationError] = useState('');
  const [savedMessage, setSavedMessage] = useState('');

  async function handleSaveTiming() {
    const parsedMinutes = Number.parseInt(customMinutesDraft, 10);
    if (
      selectedTiming === 'custom' &&
      (!Number.isInteger(parsedMinutes) ||
        parsedMinutes < 1 ||
        parsedMinutes > 1440)
    ) {
      setValidationError('Escribe un valor entre 1 y 1440 minutos.');
      setSavedMessage('');
      return;
    }

    setValidationError('');
    setSavedMessage('');
    const saved = await onSaveTiming(
      selectedTiming,
      selectedTiming === 'custom' ? parsedMinutes : customMinutes,
    );
    if (saved) setSavedMessage('Preferencia de recordatorio guardada.');
  }

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.details}>
          <Text style={styles.title}>Recordatorios de tareas</Text>
          <Text style={styles.caption}>
            Recibe un aviso antes del inicio de cada tarea programada.
          </Text>
        </View>
        <Switch
          accessibilityLabel="Activar recordatorios de tareas"
          disabled={isSaving}
          onValueChange={onEnabledChange}
          trackColor={{ false: '#CDD2C8', true: '#8BA98D' }}
          value={enabled}
        />
      </View>

      <Text style={styles.optionHeading}>Avisarme</Text>
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ selected: selectedTiming === 'ten-minutes' }}
        disabled={isSaving}
        onPress={() => {
          setSelectedTiming('ten-minutes');
          setValidationError('');
          setSavedMessage('');
        }}
        style={styles.option}
      >
        <View style={[styles.radio, selectedTiming === 'ten-minutes' && styles.radioSelected]} />
        <Text style={styles.optionText}>10 minutos antes</Text>
      </Pressable>
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ selected: selectedTiming === 'custom' }}
        disabled={isSaving}
        onPress={() => {
          setSelectedTiming('custom');
          setValidationError('');
          setSavedMessage('');
        }}
        style={styles.option}
      >
        <View style={[styles.radio, selectedTiming === 'custom' && styles.radioSelected]} />
        <Text style={styles.optionText}>Un tiempo personalizado antes</Text>
      </Pressable>
      {selectedTiming === 'custom' ? (
        <View style={styles.customInputRow}>
          <TextInput
            accessibilityLabel="Minutos antes para el recordatorio"
            keyboardType="number-pad"
            maxLength={4}
            onChangeText={(value) => {
              setCustomMinutesDraft(value.replace(/[^\d]/g, ''));
              setValidationError('');
              setSavedMessage('');
            }}
            style={styles.customInput}
            value={customMinutesDraft}
          />
          <Text style={styles.customInputCaption}>minutos antes (1–1440)</Text>
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        disabled={isSaving}
        onPress={() => {
          void handleSaveTiming();
        }}
        style={({ pressed }) => [
          styles.saveButton,
          isSaving && styles.disabledButton,
          pressed && !isSaving && styles.pressedButton,
        ]}
      >
        <Text style={styles.saveButtonText}>
          {isSaving ? 'Guardando…' : 'Guardar preferencia'}
        </Text>
      </Pressable>
      {validationError || error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {validationError || error}
        </Text>
      ) : savedMessage ? (
        <Text accessibilityLiveRegion="polite" style={styles.savedMessage}>
          {savedMessage}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E1E3DA',
    borderRadius: 9,
    borderWidth: 1,
    marginBottom: 8,
    padding: 12,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 48,
  },
  details: {
    flex: 1,
    paddingRight: 8,
  },
  title: {
    color: '#293129',
    fontSize: 14,
    fontWeight: '700',
  },
  caption: {
    color: '#68756A',
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
  },
  optionHeading: {
    color: '#68756A',
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
    marginTop: 10,
    textTransform: 'uppercase',
  },
  option: {
    alignItems: 'center',
    flexDirection: 'row',
    minHeight: 40,
  },
  radio: {
    borderColor: '#A8B3A7',
    borderRadius: 9,
    borderWidth: 1,
    height: 18,
    marginRight: 9,
    width: 18,
  },
  radioSelected: {
    backgroundColor: '#507056',
    borderColor: '#507056',
    borderWidth: 5,
  },
  optionText: {
    color: '#293129',
    flex: 1,
    fontSize: 13,
  },
  customInputRow: {
    alignItems: 'center',
    flexDirection: 'row',
    marginBottom: 8,
    marginLeft: 27,
  },
  customInput: {
    borderColor: '#CDD8CC',
    borderRadius: 7,
    borderWidth: 1,
    color: '#293129',
    fontSize: 14,
    minHeight: 40,
    minWidth: 72,
    paddingHorizontal: 10,
  },
  customInputCaption: {
    color: '#68756A',
    fontSize: 12,
    marginLeft: 8,
  },
  saveButton: {
    alignItems: 'center',
    backgroundColor: '#35563F',
    borderRadius: 8,
    justifyContent: 'center',
    marginTop: 8,
    minHeight: 40,
    paddingHorizontal: 12,
  },
  disabledButton: {
    opacity: 0.55,
  },
  pressedButton: {
    opacity: 0.75,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  error: {
    color: '#9A382A',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 8,
  },
  savedMessage: {
    color: '#35563F',
    fontSize: 12,
    marginTop: 8,
  },
});
