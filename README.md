# PDFCHAR

Editor de PDF que corre 100 % en el navegador (nada se sube a ningún servidor).

- **Editar:** texto (fuente, negrita, cursiva), editar texto del PDF, resaltar, subrayar y tachar sobre texto real, líneas, flechas, elipses, recuadros, lápiz, notas adhesivas, **deshacer y rehacer completos** (también de páginas).
- **Borrar texto del PDF de verdad:** el hueco ya no se puede seleccionar por error (antes, al borrarlo, el texto original reaparecía); se recupera solo con Deshacer. El relleno imita el fondo y respeta líneas largas; en Seleccionar solo se resalta el texto bajo el cursor.
- **Guías de alineación** al mover (líneas magenta e imán a bordes, centros y línea base de otros textos; mantén `Alt` para mover libre).
- **Buscar** en todo el PDF (`Ctrl+F`, sin acentos ni mayúsculas), **firma rápida** guardada en el navegador, **fecha**, **imprimir** (`Ctrl+P`) y **compartir**.
- **Censurar de verdad:** las páginas con censura se convierten en imagen, el texto original desaparece. «Privacidad» hace lo mismo con toda página editada.
- **Formularios:** rellenar campos y aplanarlos.
- **Arrastrar y soltar** PDF o imágenes; **recuperación automática** del trabajo si se cierra la pestaña.
- **Diseñar:** paleta de colores, tamaño de texto, grosor, tema claro/oscuro.
- **Páginas:** girar, mover (también arrastrando miniaturas), eliminar, duplicar, unir en la posición elegida, dividir (ZIP), extraer, recortar, marca de agua y numeración.
- **Imagen a texto (OCR):** extrae el texto de fotos o capturas (también de una página de un PDF escaneado), lo puedes corregir, copiar, guardar como .txt o convertir en PDF. Descarga el motor la primera vez (necesita internet).
- **Convertir:** PDF → PNG (página o .zip), PDF → texto, imágenes → PDF, texto → PDF.
- **Office:** Word (.docx), Excel (.xlsx/.xls/.csv) y PowerPoint (.pptx) → PDF; PDF → Word, Excel y PowerPoint.
- **Escáner:** toma fotos con la cámara, endereza el documento, lo sanea (color, grises o blanco y negro) y crea un PDF.
- **Clic derecho** (o mantener pulsado en el móvil): copiar, cortar, pegar, duplicar, color, orden, alinear, añadir texto o imagen, zoom y operaciones de página. Atajos: pulsa `?`.
- **Móvil:** se instala como app (PWA) desde el menú del navegador: «Añadir a pantalla de inicio».

Estilo, colores y animaciones inspirados en la app Android Claro GT.

## Publicar en GitHub Pages

1. Crea un repositorio nuevo en GitHub y sube estos archivos a la rama `main`.
2. Ve a **Settings → Pages**.
3. En **Source** elige **GitHub Actions** (usa `.github/workflows/pages.yml`).
   - Alternativa sin Actions: **Deploy from a branch** → `main` → carpeta `/ (root)`.
4. Espera 1–2 minutos. La página quedará en `https://TU-USUARIO.github.io/NOMBRE-DEL-REPO/`.

## Estructura

`index.html` (app y motor de edición), `css/app.css` (diseño), `js/ui.js` (cinta, clic derecho, atajos, animaciones), `js/features.js` (buscar, firma, notas, imprimir, soltar, recuperación), `js/ocr.js` (imagen a texto), `js/pages.js` (dividir, extraer, recortar, marca de agua, numeración, formularios), `js/office.js` (conversiones), `js/scan.js` (escáner), `sw.js` + `manifest.webmanifest` + `icons/` (instalación en móvil).

## Notas

- Las páginas rasterizadas por censura pierden texto seleccionable, enlaces y formularios (es el precio de la censura real).
- Caracteres fuera de Windows-1252 (p. ej. chino) se guardan como «?» en texto añadido.
- La cámara en vivo solo funciona por HTTPS (GitHub Pages lo es).
- Las conversiones de Office son aproximadas: conservan texto, tablas simples e imágenes, no el diseño exacto.

## Dependencias (por CDN, sin instalar nada)

Tesseract.js 5.1.1 (solo al usar OCR), pdf-lib 1.17.1, pdf.js 3.11.174, JSZip 3.10.1, mammoth 1.6.0, SheetJS 0.18.5, PptxGenJS 3.12.0 (cdnjs) y la fuente Figtree (Google Fonts).
Para uso sin conexión, descarga esos archivos al repo y cambia las rutas en `index.html`.

## Licencia

MIT


## Estructura al publicar
`index.html` ya incluye los estilos y todo el código nuevo dentro (no depende de carpetas nuevas). Solo necesita al lado `js/office.js`, `js/scan.js`, `manifest.webmanifest`, `sw.js` e `icons/`. La carpeta `src/` es el código fuente y no es necesaria para que funcione.

## Diagnóstico
Ayuda → Diagnóstico (o `Ctrl+Mayús+L` para marcar un momento). Guarda en memoria los últimos movimientos y, al descargar, genera un ZIP con el informe y fotos de la página con los cuadros de relleno resaltados. No se envía nada automáticamente.

## Acceso
Al abrir pide usuario y contraseña (administrador: admin). El administrador crea y elimina usuarios desde Ayuda → Usuarios. Es una web estática: los usuarios viven en el navegador de cada equipo y la puerta no sustituye a una seguridad real de servidor.
