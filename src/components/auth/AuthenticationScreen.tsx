import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

type AuthenticationScreenProps = {
  isConfigured: boolean;
  initialError?: string;
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignUp: (name: string, email: string, password: string) => Promise<boolean>;
};

export function AuthenticationScreen({
  isConfigured,
  initialError = '',
  onSignIn,
  onSignUp,
}: AuthenticationScreenProps) {
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit() {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setError('Ingresa tu correo y contraseña.');
      return;
    }
    if (mode === 'signUp' && !name.trim()) {
      setError('Ingresa tu nombre.');
      return;
    }
    if (mode === 'signUp' && password !== confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setError('');
    setMessage('');
    setIsSubmitting(true);
    try {
      if (mode === 'signIn') {
        await onSignIn(normalizedEmail, password);
      } else {
        const hasSession = await onSignUp(name.trim(), normalizedEmail, password);
        if (!hasSession) {
          setMessage('Cuenta creada. Confirma tu correo y después inicia sesión.');
          setMode('signIn');
          setPassword('');
          setConfirmPassword('');
        }
      }
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'No se pudo completar el acceso. Inténtalo de nuevo.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.eyebrow}>AGENDA DIGITAL</Text>
          <Text style={styles.title}>
            {mode === 'signIn' ? 'Tu espacio, a tu ritmo.' : 'Crea tu cuenta'}
          </Text>
          <Text style={styles.description}>
            {mode === 'signIn'
              ? 'Inicia sesión para continuar con tus tareas y horarios.'
              : 'Regístrate para guardar tus tareas y horarios en tu cuenta.'}
          </Text>

          <View style={styles.form}>
            {mode === 'signUp' ? (
              <>
                <Text style={styles.label}>NOMBRE</Text>
                <TextInput
                  accessibilityLabel="Nombre"
                  autoCapitalize="words"
                  autoComplete="name"
                  onChangeText={setName}
                  placeholder="Tu nombre"
                  placeholderTextColor="#85877F"
                  style={styles.input}
                  value={name}
                />
              </>
            ) : null}
            <Text style={styles.label}>CORREO ELECTRÓNICO</Text>
            <TextInput
              accessibilityLabel="Correo electrónico"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              onChangeText={setEmail}
              placeholder="tu@correo.com"
              placeholderTextColor="#85877F"
              style={styles.input}
              value={email}
            />
            <Text style={styles.label}>CONTRASEÑA</Text>
            <TextInput
              accessibilityLabel="Contraseña"
              autoCapitalize="none"
              autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
              onChangeText={setPassword}
              placeholder="Ingresa tu contraseña"
              placeholderTextColor="#85877F"
              secureTextEntry
              style={styles.input}
              value={password}
            />
            {mode === 'signUp' ? (
              <>
                <Text style={styles.label}>CONFIRMAR CONTRASEÑA</Text>
                <TextInput
                  accessibilityLabel="Confirmar contraseña"
                  autoCapitalize="none"
                  autoComplete="new-password"
                  onChangeText={setConfirmPassword}
                  placeholder="Repite tu contraseña"
                  placeholderTextColor="#85877F"
                  secureTextEntry
                  style={styles.input}
                  value={confirmPassword}
                />
              </>
            ) : null}
            {error || initialError ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {error || initialError}
              </Text>
            ) : null}
            {message ? (
              <Text accessibilityRole="alert" style={styles.message}>
                {message}
              </Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              disabled={!isConfigured || isSubmitting}
              onPress={handleSubmit}
              style={({ pressed }) => [
                styles.submitButton,
                (!isConfigured || isSubmitting) && styles.buttonDisabled,
                pressed && isConfigured && !isSubmitting && styles.buttonPressed,
              ]}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.submitButtonText}>
                  {mode === 'signIn' ? 'Iniciar sesión' : 'Crear cuenta'}
                </Text>
              )}
            </Pressable>
            {!isConfigured ? (
              <Text style={styles.error}>
                Configura las variables EXPO_PUBLIC_SUPABASE_URL y
                EXPO_PUBLIC_SUPABASE_ANON_KEY para habilitar las cuentas.
              </Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              disabled={isSubmitting}
              onPress={() => {
                setMode(mode === 'signIn' ? 'signUp' : 'signIn');
                setError('');
                setMessage('');
              }}
              style={styles.modeButton}
            >
              <Text style={styles.modeButtonText}>
                {mode === 'signIn'
                  ? '¿No tienes cuenta? Regístrate'
                  : '¿Ya tienes cuenta? Inicia sesión'}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: '#F6F5EF',
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 28,
  },
  eyebrow: {
    color: '#68756A',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: 10,
  },
  title: {
    color: '#202820',
    fontSize: 32,
    fontWeight: '700',
  },
  description: {
    color: '#68756A',
    fontSize: 15,
    lineHeight: 22,
    marginTop: 10,
  },
  form: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E6E5DD',
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 28,
    padding: 18,
  },
  label: {
    color: '#68756A',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 7,
    marginTop: 14,
  },
  input: {
    borderColor: '#E6E5DD',
    borderRadius: 8,
    borderWidth: 1,
    color: '#202820',
    fontSize: 16,
    minHeight: 48,
    paddingHorizontal: 12,
  },
  error: {
    color: '#9A382A',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 12,
  },
  message: {
    color: '#35563F',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 12,
  },
  submitButton: {
    alignItems: 'center',
    backgroundColor: '#35563F',
    borderRadius: 8,
    justifyContent: 'center',
    marginTop: 20,
    minHeight: 48,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  buttonPressed: {
    backgroundColor: '#294631',
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  modeButton: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    minHeight: 44,
  },
  modeButtonText: {
    color: '#35563F',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
});
