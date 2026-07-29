# Ecuación Road v1.7.2 — Camión PITS con brújula, SCORM y GitHub

Videojuego educativo en Canvas para ecuaciones diferenciales de primer orden. Cada nivel es una **vuelta de carrera** y conserva la continuidad de Pulso Infinito: las preguntas, la retroalimentación y los combates no reinician la pista.

## Dinámica

- PITS académicos laterales: activación segura por proximidad.
- PITS de pregunta sobre la carretera: se capturan durante la conducción.
- PITS turbo: preguntas de mayor dificultad, calculadora integrada y avance equivalente a tres preguntas.
- Camión PITS turbo especial: identificado con brújula, zona luminosa y bono ×3.
- Tráfico, conos, barreras y rivales más numerosos.
- Fase Fórmula 1: los rivales cierran carriles y buscan el contacto.
- Choque con un F1: activa una pregunta compleja con calculadora; un acierto inmoviliza al rival.
- Final de cada vuelta: F1 especiales plantean preguntas consecutivas; dos respuestas correctas permiten completar la vuelta.

## Vueltas académicas

1. Fundamentos, PVI, existencia, unicidad y variables separables.
2. Ecuaciones homogéneas, exactas y factor integrante.
3. Ecuaciones lineales de primer orden y Bernoulli.
4. Trayectorias ortogonales, mezclas, poblaciones y modelo logístico.

## Banco verificado

- 164 preguntas PITS normales: 41 disponibles por vuelta.
- 64 PITS rigurosos: 32 de resolución completa y 32 inversos solución → EDO.
- 40 preguntas de **PITS TURBO**: 10 por vuelta, cada una con bono ×3.
- 8 controles complejos para choques y media carrera.
- 12 preguntas de F1 especiales.
- 8 desafíos de meta.
- Seis opciones distintas en cada pregunta de selección múltiple.
- Respuestas numéricas con calculadora y tolerancia controlada.
- Pistas y retroalimentaciones procedimentales.

Cada vuelta selecciona 25 preguntas normales y puede ofrecer hasta 10 oportunidades de PITS TURBO. La auditoría automática verificó opciones únicas, índices válidos, valores numéricos finitos, consistencia de MathJax y ausencia de duplicados estructurales dentro de una misma vuelta.

## MathJax SVG HD

La versión actual usa MathJax TeX→SVG local con cola serial de renderizado, sin depender de internet. Se corrigió el normalizador que podía dañar comandos como `\dfrac`; las ecuaciones se muestran en bloques de alto contraste, con escalado adaptable, SVG nítido y brillo claro en selección de opciones y respuesta correcta.

## Calificación e integridad

La nota máxima 5.00 se divide entre las vueltas elegidas. Cada vuelta superada fija un piso de nota. La quinta incidencia de integridad anula el intento y reporta 0.00 mediante SCORM 1.2.

## Archivos principales

- `index.html`: interfaz y configuración MathJax.
- `styles.css`: presentación adaptable y panel matemático HD.
- `game.js`: motor Canvas, PITS, rivales F1, calificación e informe.
- `questions.js`: banco parametrizado y verificado.
- `scorm.js`: comunicación SCORM 1.2.
- `imsmanifest.xml`: manifiesto para Brightspace.
- `VALIDACION_ECUACION_ROAD_v1.7.2.txt`: auditoría técnica y matemática.

## PITS TURBO y Camión PITS especial

Cada vuelta dispone de **10 PITS TURBO distintos** (40 en total). Cada acierto equivale a tres preguntas normales. Estos desafíos aparecen en un **camión PITS turbo** identificado por una **brújula** y una **zona luminosa de asistencia**. El banco combina resolución de PVI, cálculo de valores exactos, determinación de constantes, ecuaciones exactas, homogéneas, lineales, Bernoulli, mezclas, logística y preguntas inversas solución → EDO.

## Compatibilidad

- **GitHub Pages:** listo para publicarse como sitio estático; basta con subir todos los archivos a la raíz del repositorio y publicar `index.html`.
- **Brightspace / SCORM 1.2:** listo para importarse como paquete SCORM; el archivo `imsmanifest.xml` ya está en la raíz y la nota se reporta sobre 5.00 mediante `cmi.core.score.raw`.
