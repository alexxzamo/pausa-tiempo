# Pausa Tiempo · v1

Aplicación web instalable para registrar tiempo en español. Arranca con ocho actividades y el historial vacío. No requiere cuenta para usarla. No envía sesiones a ningún servidor ni incluye analítica. Los recursos, los iconos y las fuentes son locales.

## Usar en el iPhone

1. Una vez publicado el sitio, abre su dirección HTTPS en Safari con conexión.
2. En Compartir (puede estar en Más), toca **Añadir a pantalla de inicio**. Si falta, busca Editar acciones. Activa **Abrir como app web** si aparece y toca Añadir. [Guía de Apple](https://support.apple.com/es-es/guide/iphone/iphea86e5236/ios).
3. Abre desde el icono con internet. En Ajustes espera **Lista para usar sin conexión**. Si no aparece, comprueba la conexión y el espacio disponible, cierra las ventanas de la app y vuelve a abrirla con red.
4. Activa el modo avión, apaga también el wifi y vuelve a abrir desde el icono. Comprueba el funcionamiento con una sesión de prueba y una copia antes de registrar datos importantes.
5. Usa siempre el mismo icono. Safari, otras instalaciones, otros dispositivos o una dirección distinta pueden tener almacenes independientes.

En Hoy elige Iniciar sesión, una actividad e Iniciar. Para la cuenta atrás elige el modo y los minutos. Al llegar a cero sigue contando sin sonido. Al finalizar revisa y guarda. La sesión pendiente no suma. Añadir sesión sirve para registrar algo ya realizado, incluso con un reloj abierto. En Historial toca una entrada para editarla o eliminarla. En Ajustes toca una actividad para modificarla o archivarla. Las flechas cambian su orden.

La fecha es la local de inicio, editable, aunque se cruce medianoche. Para repartir el tiempo, corrige la duración y añade la otra parte manualmente. Las pausas se excluyen. La app recupera el reloj a partir de marcas persistidas aunque iOS suspenda el proceso. Los cambios manuales del reloj pueden alterar la duración. Corrígela en revisión o historial. La medición conserva milisegundos entre tramos y se guarda en segundos completos (mínimo un segundo). La semana empieza el lunes.

## Copias y privacidad

- En Ajustes pulsa **Crear copia JSON**. Descarga el archivo o compártelo con Archivos y elige **En mi iPhone**. Comprueba que se guardó antes de pulsar **Ya la he guardado**. El aviso semanal aparece en Hoy cuando hay datos. Guarda otra copia fuera del teléfono.
- El JSON contiene nombres, notas, sesiones, actividades archivadas, preferencias y la sesión en curso o revisión. No está cifrado. No lo subas al repositorio. Compartir el resumen diario solo incluye la fecha y los tiempos por actividad y total.
- Para recuperar una copia, guarda primero una actual. En Ajustes pulsa **Restaurar desde archivo**, elige el JSON, verifica fecha, recuentos y estado, y confirma solo si quieres **sustituir todo**, incluido el reloj actual. No hay fusión. Un reloj en marcha cuenta desde sus marcas originales. Una pausa o revisión permanece congelada. La copia contiene la fecha de confirmación conocida al generarla, así que el recordatorio puede reaparecer tras restaurar.
- Si una operación falla, comprueba el espacio disponible y vuelve a intentar. Ante un conflicto entre ventanas, conserva las correcciones aparte y vuelve a abrir una sola ventana. No borres datos para resolverlo. Si iOS elimina la caché, abre con red. Si elimina la base local, solo una copia permite recuperarla. Evita desinstalar o borrar datos antes de exportar. [Almacenamiento en WebKit](https://webkit.org/blog/14403/updates-to-storage-policy/).
- GitHub puede registrar metadatos de acceso como la IP. El alojamiento público no ofrece privacidad para el código. No alojes contenido de terceros en el mismo origen, ya que el almacenamiento web se comparte por origen.

## Ejecutar y probar

Usa Node.js 24 desde esta carpeta. No hay compilación. Ejecuta `node tests/server.cjs` y abre [la ruta local](http://127.0.0.1:4173/pausa-tiempo/). Abrir index.html como archivo no instala la PWA. Este servidor solo escucha en el ordenador.

```sh
node --test tests/core.test.mjs
# Solo para las pruebas de navegador, con Google Chrome instalado
npm install --no-save --package-lock=false playwright@1.62.1
npx playwright install webkit
node tests/browser.cjs
node tests/upgrade.cjs
```

Las pruebas usan perfiles temporales y datos sintéticos. En Chrome se desactiva la red y en WebKit se apaga el servidor de pruebas. La prueba de actualización usa una versión simulada del service worker. La emulación no verifica el comportamiento físico de iOS.

## Publicación gratuita en GitHub Pages

Solo después de autorizar la visibilidad pública de la aplicación vacía y el código, comprueba que el nombre está libre en la cuenta correcta. Crea un repositorio **público** vacío llamado `pausa-tiempo`, sin inicializarlo con archivos. Sube únicamente el contenido de este proyecto, con index.html y .nojekyll en la raíz. Si partes del ZIP, descomprímelo antes. Nunca subas el ZIP, copias, credenciales ni la carpeta superior.

Desde el repositorio local con el commit revisado, sustituye USUARIO por la cuenta confirmada y ejecuta estos comandos con Git autenticado.

```sh
git remote add origin https://github.com/USUARIO/pausa-tiempo.git
git push -u origin main
```

1. En Settings → Pages → Build and deployment elige **Deploy from a branch**, rama **main**, carpeta **/ (root)** y Save. Activa **Enforce HTTPS** cuando esté disponible.
2. Espera al despliegue correcto en Actions y usa Visit site. Comprueba que la dirección HTTPS termina en `/pausa-tiempo/`, que se sirven el manifiesto, los iconos y sw.js y que la primera carga muestra el historial vacío en un perfil limpio.
3. Comprueba el estado sin conexión y repite la apertura con la red desactivada. Instala en el iPhone desde el sitio definitivo. No hace falta GitHub para usarlo.

[Origen de publicación y planes](https://docs.github.com/es/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [HTTPS](https://docs.github.com/es/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https) · [Información de acceso](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)

## Mantenimiento

Mantén estables origen, ruta e identificador. Haz una copia antes de migrar. Para publicar cambios incrementa la versión de caché en sw.js, actualiza la lista de recursos y adapta la versión simulada en tests/server.cjs y tests/upgrade.cjs. La caché nueva se instala completa y espera al cierre de las ventanas antiguas. Vuelve a abrir con conexión. No se fuerza una recarga durante el uso.

IndexedDB guarda una instantánea con revisión en una transacción por cambio. El reloj no escribe cada segundo. La versión interna 2 envuelve el estado inicial de la versión 1 y conserva el contenido. El formato JSON es independiente, versión 1. Para futuros cambios añade migraciones explícitas y pruebas de recuperación. El orden de las actividades es el del array. Los colores y símbolos se identifican por posición estable. Conserva los índices al ampliar las listas.

Fuentes Fraunces y DM Sans bajo [SIL Open Font License 1.1](fonts/OFL.txt). Iconos originales.

## Comprobaciones pendientes en un iPhone real

- [ ] Anotar versión de iOS, instalar desde Safari, verificar el icono, modo independiente, márgenes y reapertura sin red.
- [ ] En modo avión, crear una sesión de prueba, cerrar la app, reabrir y editar. Revisar teclado, rotación, texto grande, movimiento reducido y VoiceOver.
- [ ] Medir con pantalla bloqueada varios minutos, volver tras el vencimiento de una cuenta atrás y comparar con otro reloj. Pausar, bloquear y confirmar que no suma.
- [ ] Reiniciar el teléfono con una sesión en marcha. Finalizar, corregir la duración y la nota, cerrar en revisión, reabrir y guardar una sola vez.
- [ ] Copiar el resumen, abrir la hoja de compartir y comprobar que no incluye notas. Guardar el JSON en Archivos y verificar que se puede seleccionar.
- [ ] Antes de usar datos reales, restaurar la copia de prueba, verificar los registros y eliminar solo las sesiones de prueba desde Historial. No ensayar sustituciones sobre un historial real sin una copia independiente verificada.
