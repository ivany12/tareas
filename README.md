# Shivo's Tareas

Control de producción de cocina para las tablets del local. Web propia (GitHub Pages + Firebase `shivos-gestion`), sin Claude de por medio. Mismo esquema que Reparto.

**Cómo se usa:** la tablet abre la página (queda con la sesión de Google de la tablet) → cada empleado toca su nombre y pone su PIN personal → se marca el ingreso → elige una tarea del día (según el día de la semana) → la app lo guía paso a paso, pide cantidades, fotos y deja todo registrado con la hora del servidor. "+ otra tarea" permite hacer una tarea de otro día.

## Puesta en marcha (una sola vez)
1. Firebase → proyecto `shivos-gestion` → Firestore → **Reglas** → pegar todo `firestore.rules` → Publicar. (Incluye las reglas de Reparto y Morfi sin cambios + el bloque `tareas`.)
2. GitHub → Settings → Pages → rama `main`, carpeta raíz. Firebase → Authentication → Settings → **Authorized domains** → sumar `ivany12.github.io`.
3. Abrir la página con `ivanyacar@gmail.com` → **Crear Shivo's Tareas** (carga las 12 tareas y el equipo).
4. Ajustes → Equipo → poner el PIN de cada empleado.
5. Ajustes → General → sumar el Gmail de cada tablet. Entrar en la tablet con esa cuenta y listo.

## Seguridad
- Solo entran cuentas de Google dadas de alta; solo el dueño ve estadísticas, revisión y ajustes.
- Los PIN se guardan con PBKDF2; el registro de auditoría (`ev`) y las fotos solo se pueden agregar, con hora del servidor, y no se editan ni se borran.
- Los PIN de 4 dígitos son comprobables fuera de la app por quien tenga acceso a la base: por eso las cuentas de tablet son solo de Ivan y se sacan si se pierde una tablet.
