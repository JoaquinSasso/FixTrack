# Estado del trabajo

Pausado el 13/12/2026 para seguir en la notebook. Rama: `nueva-app`. Nada de esto está publicado.

## Para seguir en otra máquina

Hace falta Node 24, Java (para el emulador) y Chrome. En la carpeta `app/`:

1. `npm ci`
2. `npm run emuladores` (base de datos local, puertos 8180 y 9199)
3. `npm run dev` y abrir http://127.0.0.1:5199/app/
4. `node tests/recorrido/basico.mjs` recorre la app de punta a punta. Deja capturas en `capturas/`.

`npm test` prueba la lógica. `npm run test:reglas` prueba los permisos, pero levanta su propio emulador: no correrlo junto con `npm run emuladores`. En Windows el emulador puede dejar un `java.exe` abierto que ocupa el puerto 8180.

## Hecho

- Permisos (`firestore.rules`): 26 pruebas pasaban. Después se cambiaron `conCuenta()` y el orden en los borrados de fotos: falta volver a correrlas.
- Lógica (`src/dominio`): 22 pruebas pasan.
- Escritas y compilando: ingreso, alta del taller, invitaciones, lista, tablero de PC, orden nueva, cámara, dictado, control de ingreso, orden, presupuesto, entrega, clientes, equipo, mensajes, números, plan, panel propio con demos, página del cliente y acta en PDF.
- Probado en navegador: crear cuenta y taller, cargar una orden y sacar fotos. El resto no se probó todavía.

## Falla abierta

Al crear el taller, la app a veces falla en `src/datos/vivo.tsx` porque `tid` llega en null a `collection()`. En la primera corrida no pasó; en la segunda sí. Sospecha, sin confirmar: en `src/datos/sesion.tsx` hay un instante en que `taller` y `yo` ya están y `tid` no, y `Guardia` (`src/App.tsx`) solo mira los dos primeros.

## Falta

1. Arreglar esa falla y terminar el recorrido básico.
2. Probar: varios teléfonos a la vez, sin señal, invitaciones, demo y «Quedármela», tablero de PC, celulares.
3. Páginas de venta, términos y privacidad: hoy son archivos vacíos. Falta también la imagen `compartir-cliente.png`.
4. Proyecto de Firebase nuevo, en el plan gratuito. `src/firebase.config.json` tiene valores locales, y `firebase.json` todavía no tiene la parte de hosting ni la de ingreso.
5. Publicar y verificar en línea.

## Decisiones

- Plan gratuito de Firebase hasta los pilotos: sin Storage ni Cloud Functions. Las fotos van en Firestore.
- Se cobra por taller. Sin facturación electrónica y sin API de WhatsApp: solo links que se abren con un toque.
- Proyecto limpio, sin migrar datos. La app anterior ya está sacada de línea.
- Provisorios, a confirmar: el nombre «Quedó Anotado» (`src/marca.json`), los precios (`src/marca.ts`) y empezar por talleres mecánicos.

Informe completo: https://claude.ai/artifact/W7JB83eEngbGZ36EEheX3M
