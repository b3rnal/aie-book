# Inspiración: premios de arte digital y web (2023–2025)

Para la versión 0.3 se estudiaron proyectos premiados en los últimos tres años para entender **qué técnica** los hace sorprendentes. No se copia ningún diseño, personaje ni recurso: AURA toma la idea técnica y la reinterpreta con sus propios datos (clima, hora, lugar, perfil). Todo lo que se ve lo genera el código en tiempo real.

| Proyecto premiado | Premio | Lo que lo hace sorprendente | Cómo lo reinterpreta AURA |
|---|---|---|---|
| **Lusion v3** (Lusion) | Awwwards Site of the Year y Developer Site of the Year 2023 | Materia viva que reacciona al cursor; física en tiempo real | **Tinta Viva**: fluido de Navier-Stokes en GPU. El giroscopio hace de gravedad, el viento real empuja, el dedo agita. Brillo de película delgada (iridiscencia). |
| **Igloo Inc** (abeto / Bureaux) | Awwwards Site of the Year 2024 | Partículas que se reorganizan en un modelo distinto según lo que eliges; cristales generados por algoritmo | **Enjambre**: decenas de miles de partículas en 3D que forman tu hora, la palabra del día y figuras. Todo el movimiento ocurre en la GPU; el giroscopio orbita la escultura. |
| **Messenger** (abeto) | Awwwards Site of the Year 2025 | Un mundo esférico diminuto que se recorre entero, en el navegador del móvil | **Mundo Mínimo**: un planeta de juguete trazado por rayos en un solo shader, con el sol en su posición real para tu hora y estación, tu ciudad marcada y las nubes de hoy. |
| **Cumulus** (MORAKANA) | Oro del Lumen Prize 2025 | Convierte datos reales de nubes en obra | **Cielo Vivo**: nubes volumétricas con la nubosidad, el viento y la altura del sol reales; el cielo se refleja en un lago. |
| **Decoding Bias** (Theresa Reiwer) | Oro del Lumen Prize 2024 | La IA como protagonista visible de la obra | Ya presente en AURA: el razonamiento del Director se muestra y la escena **Red Neural** dibuja su "pensamiento". |

## Principios que se adoptaron

1. **El sensor es parte de la obra**, no un adorno: cada escena declara si el giroscopio es gravedad, órbita, mirada o profundidad.
2. **Los datos reales mandan**: sol, nubes, viento y ubicación no son decorado; cambian la imagen.
3. **Una técnica fuerte por escena**, en lugar de muchos efectos pequeños.
4. **Móvil primero**: WebGL 1, formatos de textura que soportan los WebView de Android, resolución adaptativa y escenas pesadas (nubes) que piden menos píxeles.

## Fuentes

- Awwwards, premios anuales 2023: [Site of the Year](https://awwwards.com/annual-awards-2023/site-of-the-year) · [Developer Site of the Year](https://www.awwwards.com/annual-awards-2023/developer-site-of-the-year)
- Awwwards, premios anuales 2024: [annual-awards-2024](https://awwwards.com/annual-awards-2024) · [caso de estudio Igloo Inc](https://awwwards.com/igloo-inc-case-study.html)
- Awwwards: [Messenger](https://www.awwwards.com/messenger.html) · cobertura: [80.lv](https://80.lv/articles/deliver-mail-on-tiny-colorful-planet-in-this-relaxing-web-game)
- Lumen Prize: [ganadores 2024](https://lumenprize.com/2024-lumen-prize-winners) · [cobertura 2025 (Right Click Save)](https://www.rightclicksave.com/article/the-lumen-prize-digital-art-kunstsilo)
- Prix Ars Electronica 2025 (revisado; sus Golden Nica son obras físicas y robóticas, sin técnica trasladable a un fondo de pantalla): [ganadores](https://ars.electronica.art/prix/winners)

> Nota: Awwwards 2025 se identificó a partir de las fichas con la insignia "Site of the Year 2025"; conviene confirmarlo en la página oficial de premios anuales.

## 0.4 · La naturaleza como algoritmo

Después de la crítica de la 0.3 ("falta diseño, falta sistema"), la familia Naturaleza deja de dibujar formas y programa **reglas**. La forma emerge de ellas y la gobiernan varios factores a la vez, como en un organismo vivo.

| Sistema | Fuente | Qué gobierna cada gen |
|---|---|---|
| Filotaxis (Fibonacci) | Vogel, H. (1979) *A better way to construct the sunflower head*, Mathematical Biosciences 44 | Pulso → número de semillas (siempre un número de Fibonacci). Viento y lluvia → desviación del ángulo de oro (galaxia). Luz y luna → apertura de pétalos. Estación → caída de semillas. |
| Physarum (Micelio) | Jones, J. (2010) *Characteristics of pattern formation and evolution in approximations of Physarum transport networks*, Artificial Life 16(2) | Nubes y aridez → ángulo de sensores. Pulso → giro y densidad de la colonia. Humedad → evaporación y difusión del rastro. Calor → velocidad. Viento → deriva. Antes de fijar los rangos se hizo un barrido de parámetros fuera de línea (SA 50–70°, RA ≈ SA/2, SO 4–6, colonia ≈ 50 % de celdas). |
| Gray-Scott (Morfogénesis) | Turing, A. (1952) *The Chemical Basis of Morphogenesis*. Pearson, J. (1993) *Complex Patterns in a Simple System*, Science 261. Laplaciano de Karl Sims | El clima ordena 6 regímenes de Pearson (F, k) y mezcla los dos más afines. La inclinación hace fluir la química y el dedo siembra reactivo. |
