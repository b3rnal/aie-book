# AURA · Estrategia técnica y de producto

Cómo lanzar gratis, mantener el costo bajo control en tu propia infraestructura y llegar a una ronda de funding con métricas que la sostengan.

## 1 · Tres capas de inteligencia

| Capa | Dónde corre | Qué hace | Costo marginal |
|---|---|---|---|
| **Dispositivo** | El móvil (JS) | Contexto (hora, clima, luna, estación, fechas), Director local, perfil, recomendaciones, recordatorios, reflexión del día, aprendizaje por valoraciones | 0 |
| **IA local** | Tu servidor (Ollama u otro) | Tareas baratas y repetitivas: clasificar si un texto es apto para menores, etiquetar temas, deduplicar titulares | Solo tu hardware |
| **Claude** | API, llamado desde tu servidor | Decisiones creativas y redacción: dirección de arte, reescritura de noticias en 5 tonos, propuestas de temas para el curador | Por token, acotado por la caché |

Regla de diseño: **la app nunca depende de la nube para estar viva**. Si el servidor no responde, la app lo dice y sigue con animaciones, fechas, recordatorios y recomendaciones generadas en el dispositivo.

El enrutado es configurable sin tocar código (`server/lib/models.mjs`): `ROUTE_DESIGN`, `ROUTE_THEME`, `ROUTE_NEWS`, `ROUTE_SAFETY` = `claude | local`. Así puedes comparar calidad y costo por tarea y mover a local lo que no pierda calidad.

## 2 · Por qué escala gratis: la caché por zona

El costo **no crece con los usuarios**, crece con `zonas × climas × temas` por día:

- El Director remoto se cachea por país, ciudad, franja del día, tipo de clima, tramo de temperatura, tono, estilo y perfil resumido.
- Las noticias se reescriben **una vez por país y día** y se sirven a todos.
- La personalización individual (semilla, fusión de estilos, orden de escenas, valoraciones) la hace el dispositivo, sin llamar al modelo.

Para estimar tu presupuesto: cuenta las combinaciones activas por día, multiplica por los tokens medios de cada tarea (el servidor los registra en cada llamada con `usage`) y aplica la tarifa vigente del modelo. Mide primero con tráfico real antes de fijar cifras.

## 3 · Curaduría humana (tú validas antes de publicar)

```
 Tú: tema + instrucción ──► IA propone (estilo, escena, tono, titular, bajada, razones)
                                         │
                       ┌── rechazar ◄────┤
                       ▼                 ▼
                    borrador         aprobar (fechas · regiones · público)
                                         │
                                         ▼
                        GET /aura/themes → solo lo aprobado llega a la app
```

- Las propuestas nunca se publican solas; el estado `aprobado` solo existe después de una propuesta.
- Cada tema define público (todos, adolescentes, adultos); la app lo filtra contra la edad del perfil.
- Las noticias en tono infantil pasan por un clasificador de seguridad; si falla, esa noticia no se muestra a menores.

## 4 · Privacidad

- El perfil vive solo en el dispositivo (`localStorage`). Al modelo remoto solo viaja un **resumen sin datos personales** (rango de edad, personalidad, gustos) y solo si el usuario activa el modelo remoto.
- La ubicación precisa es opcional; sin GPS se usa la zona horaria.
- Los recordatorios no salen del dispositivo.

Antes del lanzamiento conviene una política de privacidad y la declaración de datos de Google Play / App Store que reflejen esto, y revisar las reglas de apps con público infantil de cada tienda si se promociona para menores.

## 5 · Noticias: licencias

Reescribir titulares requiere fuentes con permiso de uso: APIs de agencias con licencia, feeds con términos que lo permitan o acuerdos directos con medios. `server/data/headlines.json` es solo un ejemplo. Mostrar siempre la fuente original y enlazarla.

## 6 · Plataformas

| | Android | iOS |
|---|---|---|
| App (revista, perfil, estudio) | Capacitor | Capacitor |
| Fondo animado del sistema | `WallpaperService` nativo (fase 2) | Apple no permite fondos animados de terceros |
| Alternativa | — | Fondo estático diario, Live Photo exportada, widgets (WidgetKit) |
| Avisos | Notificaciones locales | Notificaciones locales |

## 7 · Métricas para el funding

Lo que un inversionista querrá ver, y que la app ya puede medir (con consentimiento):

| Métrica | De dónde sale |
|---|---|
| Retención D1 / D7 / D30 | Aperturas diarias de la obra nueva |
| Valoración media y tendencia | Estrellas por obra (hoy locales; agregarlas por región en el backend) |
| Exportaciones / fondos establecidos | Botón de exportar y compartir |
| Uso de la revista | Páginas vistas por sesión |
| Costo por usuario activo | `usage` del servidor ÷ usuarios activos (debe bajar al crecer, gracias a la caché) |
| Temas curados publicados | Estudio |

Modelo sugerido: gratis con todo lo de dispositivo; más adelante, ediciones especiales curadas, estilos premium o marca blanca para empresas (fondos y revistas corporativas), que además demuestran las capacidades de Seven-bits.
