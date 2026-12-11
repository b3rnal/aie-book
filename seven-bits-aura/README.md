# ✦ AURA · by Seven-bits

**Una revista digital animada y fondos de pantalla vivos que leen el mundo.** AURA toma el clima, la hora, el país, la zona, la estación, la fase lunar y el calendario cultural, y un *Director IA* compone una obra animada **única para cada dispositivo y cada día**.

> Prueba de concepto · motor web (Canvas 2D + WebGL) empaquetado con Capacitor → **una sola base de código para Android e iOS**.

| Fibonacci · día | Fibonacci · tormenta | Micelio · lluvia | Micelio · niebla | Morfogénesis · lluvia | Morfogénesis · sol |
|---|---|---|---|---|---|
| ![](docs/shots/50-fibonacci-dia.jpg) | ![](docs/shots/51-fibonacci-tormenta.jpg) | ![](docs/shots/52-micelio-lluvia.jpg) | ![](docs/shots/53-micelio-niebla.jpg) | ![](docs/shots/54-morfogenesis-lluvia.jpg) | ![](docs/shots/55-morfogenesis-sol.jpg) |

| Tinta Viva | Mundo Mínimo | Enjambre | Cielo Vivo · ocaso | Cielo Vivo · noche | Ajustes por escena |
|---|---|---|---|---|---|
| ![](docs/shots/41-fluid-tilt.jpg) | ![](docs/shots/43-planet-orbit.jpg) | ![](docs/shots/44-swarm-hora.jpg) | ![](docs/shots/46-clouds-tarde.jpg) | ![](docs/shots/48-clouds-noche.jpg) | ![](docs/shots/49-panel-escena.jpg) |

| Perfil inicial | Revista · portada | Art Déco | Arte popular mx | Bauhaus × Andino | Estudio (curador) |
|---|---|---|---|---|---|
| ![](docs/shots/20-onboarding.jpg) | ![](docs/shots/30-mag-portada.jpg) | ![](docs/shots/22-lens-deco.jpg) | ![](docs/shots/23-lens-popular_mx.jpg) | ![](docs/shots/26-lens-bauhaus-andino.jpg) | ![](docs/shots/28-studio-proposal.jpg) |

| Automático | Corrientes | Código Vivo | Aurora | Cristal (tormenta) | Panel del Director |
|---|---|---|---|---|---|
| ![](docs/shots/00-auto.jpg) | ![](docs/shots/01-flow.jpg) | ![](docs/shots/02-glyphs.jpg) | ![](docs/shots/09-aurora-dusk.jpg) | ![](docs/shots/07-glass-storm.jpg) | ![](docs/shots/11-panel-ia.jpg) |

---

## Qué hace hoy

| Capacidad | Detalle |
|---|---|
| **Contexto real** | Zona horaria, país e idioma (sin permisos) · GPS opcional + geocodificación inversa · clima en vivo ([Open-Meteo](https://open-meteo.com), sin API key) · amanecer/ocaso · estación por hemisferio · fase lunar calculada · efemérides (temporada decembrina, Día de Muertos, fiestas patrias…). Sin red, todo tiene respaldo sintetizado. |
| **Director IA** | Convierte el contexto en un vector de rasgos (calma, energía, humedad, frío, cielo, festivo…), puntúa las 6 escenas, suma lo **aprendido de tus valoraciones** y emite un `DesignSpec` (escena, paleta, parámetros, palabra de ánimo) con su **razonamiento visible**. |
| **6 escenas clásicas** | **Corrientes** (campo de flujo con viento real) · **Código Vivo** (glifos que esculpen hora y ciudad) · **Aurora** (shader WebGL con la luna del día) · **Tipografía Viva** (partículas con física de resorte) · **Cristal** (gotas, nieve, relámpagos, niebla, luciérnagas) · **Red Neural** (el pensamiento de la IA, con las señales reales viajando). |
| **4 escenas de GPU con giroscopio** | **Tinta Viva**: fluido de Navier-Stokes real; inclinas el teléfono y la tinta se vierte, el viento real la empuja, una sacudida la hace estallar, con brillo iridiscente. **Mundo Mínimo**: un planeta diminuto con el sol donde está ahora para ti, tu ciudad marcada con un faro, nubes según el clima de hoy y luces de ciudad de noche; el giroscopio orbita la cámara. **Enjambre**: decenas de miles de partículas en 3D que forman tu hora, la palabra del día, un planeta, un nudo y una galaxia. **Cielo Vivo**: nubes volumétricas con la nubosidad, el viento y la altura del sol reales, reflejadas en un lago; el giroscopio es tu mirada. Inspiración y fuentes en [`docs/inspiracion.md`](docs/inspiracion.md). |
| **Familia Naturaleza: sistemas emergentes (0.4)** | Aquí no se dibuja la imagen. Se escriben reglas simples, y la forma **emerge** de ellas, como en la naturaleza. Un **genoma del día** (`core/genome.js`) traduce el contexto en genes: calor, humedad, viento, lluvia, nubes, luz, luna, estación, pulso, carácter, azar. Esos genes fijan la anatomía de cada sistema. **Fibonacci**: filotaxis real (ángulo de oro 137.508°, r = c√n, recuentos de Fibonacci). El viento y la lluvia desvían el ángulo y convierten el girasol en galaxia. El otoño deshoja las semillas, que caen con la gravedad del teléfono. **Micelio**: *Physarum polycephalum* (modelo de agentes de Jones, 2010). Decenas de miles de agentes huelen, giran, avanzan y dejan rastro, y así emerge una red de venas. La humedad fija cuánto dura el rastro, las nubes el ángulo de los sensores, el calor la velocidad. Tu dedo es comida nueva. **Morfogénesis**: reacción-difusión de Gray-Scott en GPU, la química con la que Turing explicó las manchas y rayas de los animales. El clima elige el régimen (células, coral, laberinto, gusanos, ondas) y la inclinación hace fluir la química. Cada escena muestra su ADN en el razonamiento de la IA. |
| **Movimiento y profundidad** | Cada escena declara cómo usa el sensor (gravedad, órbita, mirada o profundidad por capas). Las escenas clásicas ganan *parallax* 3D: fondo, motivos y clima se mueven a distinta distancia. Sin giroscopio responde al ratón o a una deriva suave. iOS pide permiso al primer toque. **Escenas → Movimiento**: activar/desactivar, intensidad de profundidad y recentrar. |
| **Ajustes por escena** | Cada escena trae sus propios controles (gravedad, iridiscencia, órbita, distancia, nubosidad, tamaño de partícula…), se aplican en vivo y se recuerdan por escena. |
| **Clima global** | La lluvia, nieve y relámpagos reales se superponen a *cualquier* escena. |
| **Tonos / personalidades** | Infantil (apto menores) · Divertido · Sereno · Serio · Crudo (+16). Cambian el texto **y** la estética (saturación, ritmo, rebote, grano). Incluye la demo "misma noticia, 5 personalidades". |
| **Única y diaria** | Semilla = `hash(dispositivo · día · zona)`. A medianoche nace una obra nueva; si el clima cambia, la obra cambia. Historial en la Galería. |
| **Valoración** | 1–5 ★ por obra → ajusta el sesgo por escena (±1) que el Director usa en el siguiente ranking. |
| **Laboratorio** | Simula cualquier hora y clima para ver cómo reacciona la IA (ideal para demos con clientes). |
| **Rendimiento móvil** | DPR limitado, calidad automática según FPS reales, modo batería, pausa en segundo plano. |
| **Perfil (formulario)** | 5 preguntas al inicio, editable cuando quieras: edad, personalidad (Explorador, Soñador, Analítico, Festivo, Sereno, Rebelde), estilos favoritos, intereses, ritmo, cantidad de texto, noticias y calendario. La edad **bloquea tonos**: menor → solo Infantil; adolescente → sin Crudo. Se guarda solo en el dispositivo. |
| **14 estilos (lentes)** | Art Nouveau · Art Déco · Bauhaus · Constructivismo · Ukiyo-e · Arte popular mexicano · Pop Art · Op Art · Psicodelia 60s · Synthwave 80s · Suizo · Textil andino · Geometría islámica · Zen. Cada uno trae paletas curadas, tipografía y una **capa de motivos animados**; el Director puede **fusionar dos** (p. ej. Bauhaus × Andino). |
| **Revista animada** | Botón 📖 o tecla `M`: 7 páginas (portada, cielo, tema, noticias, agenda, para ti, créditos); cada página cambia la animación de fondo al deslizar. |
| **Sin noticias, igual viva** | La app indica claramente el estado: *demo*, *en vivo*, *desactivadas* o *sin conexión*. Sin noticias, la revista se llena con análisis **en el dispositivo**: cielo, clima, fechas, recordatorios, recomendaciones y una reflexión del día. Cada bloque lleva su origen: 📱 dispositivo · ☁️ nube · ✔ curado. |
| **Fechas y recordatorios** | Calendario por país (MX, LatAm, EE. UU., España) + internacionales + astronomía, con fechas móviles calculadas (Pascua, Acción de Gracias…). Recordatorios propios (una vez, diario, semanal, anual) con aviso del sistema. |
| **Estudio del curador** | Tú das el tema y la instrucción → la IA propone estilo, escena, tono, titular y bajada con su razonamiento → **tú apruebas o rechazas**. Solo lo aprobado se publica, con fechas, regiones y público. Exporta/importa JSON o sincroniza desde tu servidor. |
| **Exportar** | PNG a resolución nativa con firma Seven·Bits; en Android usa la hoja de compartir del sistema ("Establecer como fondo"). |

## Arquitectura

```
 Contexto ──► Director IA ──► DesignSpec ──► Motor ──► Escena (2D / WebGL) + capa de clima
 (sentidos)   local | remoto   (contrato JSON)   (FPS, DPR)      ▲
                    ▲                                            │ dedo (interacción)
        Memoria: valoraciones → sesgos aprendidos ◄── Galería / ★
```

```
www/
  js/core/  util.js (azar sembrado, ruido Perlin, color) · context.js · director.js
            narrator.js (tonos + noticias) · store.js (memoria) · engine.js
            styles.js (14 lentes + motivos) · profile.js · calendar.js · reminders.js
            insights.js (análisis en el dispositivo) · themes.js (temas curados)
            sensors.js (giroscopio) · gl.js (utilidades WebGL)
  js/scenes/ registry.js + flow, glyphs, aurora, typo, glass, neural + fluid, planet, swarm, clouds
  js/ui/     profile-form.js · studio.js · magazine.js
  js/app.js  orquestación + UI
server/      index.mjs (Director, temas, noticias) · lib/models.mjs (Claude + IA local) · lib/cache.mjs
scripts/     build-single.mjs (HTML único) · screenshots.mjs, -v2, -v3 (prueba visual, giroscopio simulado)
docs/        ai-director.md (contrato) · inspiracion.md (premios estudiados) · estrategia.md (IA híbrida, costos, curaduría, funding) · shots/
```

Cero dependencias en tiempo de ejecución: JavaScript plano, sin bundler. Cada escena cumple un contrato de 3 métodos (`resize`, `frame`, `dispose`), así que añadir una nueva es un archivo.

## Probarlo

### 1 · En el navegador (30 segundos)
```bash
cd seven-bits-aura
npm run serve            # http://localhost:5173
```
Atajos de teclado: `R` nueva variante · `W` modo fondo · `D` panel del Director · `M` revista.

### 2 · En Android, sin compilar (PWA)
Sirve `www/` por HTTPS (cualquier hosting estático) → ábrelo en Chrome Android → **Menú ⋮ → Instalar app**. Corre a pantalla completa, offline y con GPS.

### 3 · App nativa Android (Capacitor)
El proyecto `android/` ya está generado (ícono, pantalla de carga, permiso de ubicación aproximada y avisos nativos para los recordatorios). Requisitos: JDK 21 y Android SDK (o Android Studio).
```bash
npm install
npx cap sync android                          # copia www/ al proyecto nativo
cd android && ./gradlew assembleDebug         # → app/build/outputs/apk/debug/app-debug.apk
```
O `npm run android:open` para compilar y ejecutar desde Android Studio. El APK de depuración se instala directo en el teléfono (activa *Instalar apps de origen desconocido*); para Google Play hace falta un AAB firmado con tu llave de publicación.

### 4 · iOS (mismo código)
Requisitos: macOS + Xcode. `npm run ios:add && npx cap sync ios && npm run ios:open`. Añade `NSLocationWhenInUseUsageDescription` en `Info.plist`.

### Demo de un solo archivo
`npm run build:single` → `dist/aura.html`, autocontenido (≈260 KB), para enviar por correo o abrir sin servidor.

## Tu servidor: Claude + IA local

El motor local ya es explicable y funciona offline. [`server/`](server/index.mjs) es lo que despliegas en tu infraestructura:

| Ruta | Qué hace | Modelo |
|---|---|---|
| `POST /aura/director` | DesignSpec (escena, estilo, paleta, razonamiento) | Claude · caché por zona y día |
| `POST /aura/themes/propose` | Propuesta de tema para el Estudio (protegible con `AURA_STUDIO_KEY`) | Claude |
| `GET /aura/themes` | Solo temas **aprobados** (`data/themes.json`) | — |
| `GET /aura/news?country=MX` | Titulares reescritos en 5 tonos + revisión de la versión infantil | Claude + IA local (Ollama) |

```bash
cd server && npm install
ant auth login             # o ANTHROPIC_API_KEY en el servidor
LOCAL_LLM_URL=http://localhost:11434 npm start   # IA local opcional
```

En la app: **✦ → IA → Modelo remoto** (Director), **Ajustes → Noticias** (endpoint de noticias) y **Estudio → Servidor** (temas). Si algo falla, la app vuelve sola a lo local y lo dice. Contrato en [`docs/ai-director.md`](docs/ai-director.md); costos, privacidad y plan de funding en [`docs/estrategia.md`](docs/estrategia.md).

## Ruta a producción

| Fase | Entregable |
|---|---|
| **1 · PoC (esto)** | Motor, 6 escenas, 14 estilos, perfil, revista, calendario y recordatorios, estudio del curador, Director local + remoto, servidor Claude + IA local, PWA + Capacitor. |
| **2 · Fondo vivo real en Android** | `WallpaperService` nativo con `GLSurfaceView`. El shader de Aurora es GLSL y se reutiliza casi tal cual; las escenas 2D se portan a shaders o se pre-renderizan en video corto en bucle. |
| **3 · iOS** | Apple **no permite** fondos animados de terceros: entregamos fondo estático diario + exportación como Live Photo + widgets (WidgetKit) que muestran la obra del día. |
| **4 · Backend y noticias** | Generación programada diaria por zona; noticias reales reescritas por el LLM en cada tono, con filtros de clasificación por edad; valoraciones globales para aprender por región, temporada y segmento. |

> Nota honesta de la PoC: los titulares del tono son **de demostración** (ficticios) y se marcan así en la app; `server/data/headlines.json` trae dos ejemplos que debes sustituir por fuentes con licencia. Las llamadas reales a Claude y Ollama no se ejecutaron aquí (sin credenciales): el servidor arranca y responde, y la app cae a lo local cuando el modelo no contesta. La compilación nativa de Android no se ejecutó en este entorno (sin Android SDK); la app se verificó en Chromium con viewport de Android, sin errores, en todas las escenas.
