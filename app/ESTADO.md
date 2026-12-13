# Estado del trabajo

Al 13/12/2026. Rama: `nueva-app`. La app está completa y probada en local. Nada está publicado: falta el proyecto de Firebase.

## Para seguir en otra máquina

Hace falta Node 24 o más nuevo, Java 21 (firebase-tools avisa que pronto va a pedir 25), Chrome y firebase-tools, que no está en `package.json`: `npm i -g firebase-tools`. En la carpeta `app/`:

1. `npm ci`
2. `npm run emuladores` (base de datos local, puertos 8180 y 9199)
3. `npm run dev` y abrir http://127.0.0.1:5199/app/

Para ver la versión compilada tal como va a estar en línea, en lugar de los pasos 2 y 3: `npm run probar-publicada` y abrir http://127.0.0.1:5180

## Pruebas

- `npm test`: la lógica, 23 pruebas.
- `npm run test:reglas`: los permisos, 26 pruebas.
- `npm run pruebas`: usa la app en Chrome y deja capturas en `capturas/`. Uno solo: `SOLO=pc npm run pruebas`.

Las dos últimas levantan su propio emulador en otros puertos (8280, 9299 y 5299): no tocan lo que cargaste en `npm run emuladores`.

  - `basico`: una orden de punta a punta, con el cliente y el PDF.
  - `control`: saltear o apagar el control, código para el conforme, versiones del presupuesto, services y tablero en pantallas chicas.
  - `equipo`: varios teléfonos, invitaciones, sin señal, bajas y cambio de taller.
  - `demo`: panel propio, demo, «Quedármela» y vencimiento, en los dos rubros.
  - `pc`: tablero, deuda, garantía, números, mensajes, planilla y salir.
  - `publicada`: direcciones, encabezados y abrir sin señal. Aparte, con `npm run probar-publicada` corriendo: `BASE=http://127.0.0.1:5180 PUERTO_DATOS=8180 PUERTO_CUENTAS=9199 node tests/recorrido/publicada.mjs`. Borra los datos cargados ahí.

En Windows el emulador puede dejar un `java.exe` abierto que ocupa el puerto 8180.

## Publicar

1. Crear el proyecto en Firebase, plan gratuito. La base va en `southamerica-east1` y después no se puede cambiar de región.
2. Agregar una app web y copiar sus valores en `src/firebase.config.json`.
3. Si la dirección no es quedoanotado.web.app, cambiar `sitio` en `src/marca.json`.
4. `firebase deploy --project ID-DEL-PROYECTO`. Compila y sube páginas, permisos e ingreso. Se frena sola si la configuración es la local o es de otro proyecto.
5. Revisar en la consola que estén activos correo, Google y anónimo. La parte `auth` de `firebase.json` no se pudo probar en local.
6. Crear la cuenta propia en la app y, en la consola, un documento `administradores/{uid}` para abrir el panel propio.

El `firebase.json` de la raíz del repositorio es de la app anterior: publicar siempre desde `app/`.

## Falta probar en línea

- Entrar con Google y el correo para recuperar la contraseña.
- iPhone con Safari: instalar, cámara y dictado. Las páginas de venta dicen que anda.
- Un teléfono Android de verdad, con cámara real y mala señal.

## Antes de vender

- Confirmar el nombre «Quedó Anotado» (`src/marca.json`) y buscarlo en el INPI.
- Confirmar los precios. Están solo en `src/planes.ts`.
- Términos y privacidad son un borrador: los tiene que ver un abogado. Faltan CUIT y domicilio, y preguntarle si corresponde el botón de arrepentimiento. Plazos que elegí yo: 15 días de aviso para subir precios y 30 antes de borrar datos. También puse ajuste cada cuatro meses, año sin ajustes y un tope de responsabilidad de 12 meses de pago.
- Las fotos ocupan hasta 300 KB y el plan gratuito guarda 1 GiB: entran unas 4.000 entre todos los talleres. La pantalla Plan de la app dice «fotos sin límite».

## Decisiones

- Plan gratuito de Firebase hasta los pilotos: sin Storage ni Cloud Functions. Las fotos van en Firestore.
- Se cobra por taller. Sin facturación electrónica y sin API de WhatsApp: solo links que se abren con un toque.
- Proyecto limpio, sin migrar datos. La app anterior ya está sacada de línea.
- El control de ingreso es opcional: se saltea en cada orden, con advertencia, o se apaga en Datos del taller. Si hay fotos, quedan fijas igual.
- Sin firma dibujada: el cliente da el conforme desde su teléfono (link o código en pantalla). Si no tiene teléfono, queda anotado quién del taller lo registró.
- Se empieza por talleres mecánicos (provisorio).

## Imágenes de las páginas

`SOLO=../../scripts/capturas-ventas npm run pruebas` rehace las pantallas de `public/ventas/`. `node scripts/compartir.mjs` rehace las dos que muestra WhatsApp al mandar un link.

Informe completo: https://claude.ai/artifact/W7JB83eEngbGZ36EEheX3M
