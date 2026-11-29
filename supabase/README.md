# Configuración de Supabase

1. Crea un proyecto en Supabase y habilita el proveedor **Email** en Authentication.
2. Ejecuta [`schema.sql`](./schema.sql) en el SQL Editor del proyecto. Las políticas RLS restringen las tareas y el perfil al usuario autenticado propietario de cada fila.
3. Copia `.env.example` a `.env` y sustituye los valores con el Project URL y la publishable/anon key del proyecto. No uses una `service_role` o secret key en la app.
4. Reinicia Expo después de configurar las variables para que cargue los valores `EXPO_PUBLIC_*`.
5. Si está habilitada la confirmación de correo, el usuario debe confirmar el enlace recibido y luego iniciar sesión en la app.

Las tareas y el horario fijo se guardan en tablas separadas asociadas al ID del usuario. La configuración de Supabase es necesaria para el registro, el inicio de sesión y la sincronización.

Al iniciar sesión, la app migra el horario fijo local anterior a la cuenta si esta todavía no tiene uno guardado. Las tareas anteriores no se migran porque la versión previa solo las mantenía en memoria.
