# Despliegue — Ecuación Road v1.7.2

## Uso en GitHub Pages

1. Descomprima el paquete.
2. Suba **todos** los archivos del contenido a la raíz del repositorio.
3. Verifique que `index.html` quede en la raíz.
4. En GitHub vaya a **Settings → Pages**.
5. Seleccione **Deploy from a branch**.
6. Elija la rama principal y la carpeta `/root`.

El juego funciona como sitio estático y no requiere servidor adicional ni dependencias externas.

## Uso en Brightspace / SCORM 1.2

1. **No descomprima** el ZIP al momento de importarlo en Brightspace.
2. Importe el archivo ZIP completo como **paquete SCORM 1.2**.
3. Verifique que `imsmanifest.xml` esté en la raíz del ZIP.
4. El recurso de inicio es `index.html`.
5. La nota se envía a Brightspace sobre **5.00** usando `cmi.core.score.raw`.

## Qué reporta a Brightspace

- Nota actual y final.
- Estado `incomplete`, `passed` o `failed`.
- Progreso de vuelta y fase.
- Datos resumidos en `cmi.suspend_data`.

## Recomendación de prueba

Antes de habilitarlo para estudiantes, pruebe:

- inicio en pantalla completa,
- PITS normales y PITS turbo,
- camión PITS con brújula,
- calculadora,
- preguntas y brillo de selección/respuesta correcta,
- cambio de vuelta,
- envío de nota,
- descarga del informe HTML.
