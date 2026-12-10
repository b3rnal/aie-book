# ✦ AURA · by Seven-bits

**Fondos de pantalla vivos que lee el mundo.** AURA toma el clima, la hora, el país, la zona, la estación, la fase lunar y el calendario cultural, y un *Director IA* compone una obra animada **única para cada dispositivo y cada día**.

> Prueba de concepto · motor web (Canvas 2D + WebGL) empaquetado con Capacitor → **una sola base de código para Android e iOS**.

| Automático | Corrientes | Código Vivo | Aurora | Cristal (tormenta) | Panel del Director |
|---|---|---|---|---|---|
| ![](docs/shots/00-auto.jpg) | ![](docs/shots/01-flow.jpg) | ![](docs/shots/02-glyphs.jpg) | ![](docs/shots/09-aurora-dusk.jpg) | ![](docs/shots/07-glass-storm.jpg) | ![](docs/shots/11-panel-ia.jpg) |

---

## Qué hace hoy

| Capacidad | Detalle |
|---|---|
| **Contexto real** | Zona horaria, país e idioma (sin permisos) · GPS opcional + geocodificación inversa · clima en vivo ([Open-Meteo](https://open-meteo.com), sin API key) · amanecer/ocaso · estación por hemisferio · fase lunar calculada · efemérides (temporada decembrina, Día de Muertos, fiestas patrias…). Sin red, todo tiene respaldo sintetizado. |
| **Director IA** | Convierte el contexto en un vector de rasgos (calma, energía, humedad, frío, cielo, festivo…), puntúa las 6 escenas, suma lo **aprendido de tus valoraciones** y emite un `DesignSpec` (escena, paleta, parámetros, palabra de ánimo) con su **razonamiento visible**. |
| **6 escenas** | **Corrientes** (campo de flujo con viento real) · **Código Vivo** (glifos que esculpen hora y ciudad) · **Aurora** (shader WebGL con la luna del día) · **Tipografía Viva** (partículas con física de resorte) · **Cristal** (gotas, nieve, relámpagos, niebla, luciérnagas) · **Red Neural** (el pensamiento de la IA, con las señales reales viajando). |
| **Clima global** | La lluvia, nieve y relámpagos reales se superponen a *cualquier* escena. |
| **Tonos / personalidades** | Infantil (apto menores) · Divertido · Sereno · Serio · Crudo (+16). Cambian el texto **y** la estética (saturación, ritmo, rebote, grano). Incluye la demo "misma noticia, 5 personalidades". |
| **Única y diaria** | Semilla = `hash(dispositivo · día · zona)`. A medianoche nace una obra nueva; si el clima cambia, la obra cambia. Historial en la Galería. |
| **Valoración** | 1–5 ★ por obra → ajusta el sesgo por escena (±1) que el Director usa en el siguiente ranking. |
| **Laboratorio** | Simula cualquier hora y clima para ver cómo reacciona la IA (ideal para demos con clientes). |
| **Rendimiento móvil** | DPR limitado, calidad automática según FPS reales, modo batería, pausa en segundo plano. |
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
            narrator.js (tonos + noticias demo) · store.js (memoria) · engine.js
  js/scenes/ registry.js + flow, glyphs, aurora, typo, glass, neural
  js/app.js  orquestación + UI
server/      director-endpoint.mjs → Director remoto con Claude (opcional)
scripts/     build-single.mjs (HTML único) · screenshots.mjs (prueba visual)
docs/        ai-director.md (contrato y conexión del LLM) · shots/
```

Cero dependencias en tiempo de ejecución: JavaScript plano, sin bundler. Cada escena cumple un contrato de 3 métodos (`resize`, `frame`, `dispose`), así que añadir una nueva es un archivo.

## Probarlo

### 1 · En el navegador (30 segundos)
```bash
cd seven-bits-aura
npm run serve            # http://localhost:5173
```
Atajos de teclado: `R` nueva variante · `W` modo fondo · `D` panel del Director.

### 2 · En Android, sin compilar (PWA)
Sirve `www/` por HTTPS (cualquier hosting estático) → ábrelo en Chrome Android → **Menú ⋮ → Instalar app**. Corre a pantalla completa, offline y con GPS.

### 3 · App nativa Android (Capacitor)
Requisitos: Android Studio + JDK 21.
```bash
npm install
npm run android:add      # crea el proyecto nativo android/
npm run android:sync
npm run android:open     # compila y ejecuta desde Android Studio
```
Para el GPS añade a `android/app/src/main/AndroidManifest.xml`:
`<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />`

### 4 · iOS (mismo código)
Requisitos: macOS + Xcode. `npm run ios:add && npx cap sync ios && npm run ios:open`. Añade `NSLocationWhenInUseUsageDescription` en `Info.plist`.

### Demo de un solo archivo
`npm run build:single` → `dist/aura.html`, autocontenido (≈120 KB), para enviar por correo o abrir sin servidor.

## Conectar un modelo real (Director remoto)

El motor local ya es explicable y funciona offline. Para que un LLM tome las decisiones, ve a **Panel ✦ → IA → Modelo remoto** y apunta a tu endpoint. Hay un servidor de ejemplo con Claude y salida estructurada en [`server/`](server/director-endpoint.mjs); el contrato está en [`docs/ai-director.md`](docs/ai-director.md). Si el endpoint falla, la app vuelve sola al motor local.

## Ruta a producción

| Fase | Entregable |
|---|---|
| **1 · PoC (esto)** | Motor, 6 escenas, Director local + remoto, tonos, valoración local, exportación, PWA + Capacitor. |
| **2 · Fondo vivo real en Android** | `WallpaperService` nativo con `GLSurfaceView`. El shader de Aurora es GLSL y se reutiliza casi tal cual; las escenas 2D se portan a shaders o se pre-renderizan en video corto en bucle. |
| **3 · iOS** | Apple **no permite** fondos animados de terceros: entregamos fondo estático diario + exportación como Live Photo + widgets (WidgetKit) que muestran la obra del día. |
| **4 · Backend y noticias** | Generación programada diaria por zona; noticias reales reescritas por el LLM en cada tono, con filtros de clasificación por edad; valoraciones globales para aprender por región, temporada y segmento. |

> Nota honesta de la PoC: los titulares del tono son **de demostración** (ficticios) y se marcan así en la app. La compilación nativa de Android no se ejecutó en este entorno (sin Android SDK); la app se verificó en Chromium con viewport de Android, sin errores, en todas las escenas.
