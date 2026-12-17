# Taller PDF

Editor de PDF que corre 100 % en el navegador (nada se sube a ningún servidor).

- **Editar:** edición de texto por párrafos, texto nuevo, resaltar, rectángulos, tachar, lápiz, firma, buscar (Ctrl+F), deshacer y rehacer.
- **Objetos:** seleccionar uno o varios, mover, redimensionar con manijas, copiar/cortar/pegar/duplicar, menú de clic derecho y atajos de teclado.
- **Páginas:** girar, mover, eliminar, unir, extraer una página, numerar y marca de agua.
- **Diseñar:** paleta de colores, tamaño de texto, grosor, tema claro/oscuro.
- **Páginas:** girar, mover, eliminar y unir PDF.
- **Convertir:** PDF → PNG (página o .zip), PDF → texto, imágenes → PDF, texto → PDF.
- **Office:** Word (.docx), Excel (.xlsx/.xls/.csv) y PowerPoint (.pptx) → PDF; PDF → Word, Excel y PowerPoint.
- **Escáner:** toma fotos con la cámara, endereza el documento, lo sanea (color, grises o blanco y negro) y crea un PDF.
- **Móvil:** se instala como app (PWA) desde el menú del navegador: «Añadir a pantalla de inicio».

Estilo, colores y animaciones inspirados en la app Android Claro GT.

## Publicar en GitHub Pages

1. Crea un repositorio nuevo en GitHub y sube estos archivos a la rama `main`.
2. Ve a **Settings → Pages**.
3. En **Source** elige **GitHub Actions** (usa `.github/workflows/pages.yml`).
   - Alternativa sin Actions: **Deploy from a branch** → `main` → carpeta `/ (root)`.
4. Espera 1–2 minutos. La página quedará en `https://TU-USUARIO.github.io/NOMBRE-DEL-REPO/`.

## Estructura

`index.html` (app), `js/objects.js` (motor de edición), `js/office.js` (conversiones), `js/scan.js` (escáner), `sw.js` + `manifest.webmanifest` + `icons/` (instalación en móvil).

## Notas

- La cámara en vivo solo funciona por HTTPS (GitHub Pages lo es).
- Las conversiones de Office son aproximadas: conservan texto, tablas simples e imágenes, no el diseño exacto.

## Dependencias (por CDN, sin instalar nada)

pdf-lib 1.17.1, pdf.js 3.11.174, JSZip 3.10.1, mammoth 1.6.0, SheetJS 0.18.5, PptxGenJS 3.12.0 (cdnjs) y la fuente Figtree (Google Fonts).
Para uso sin conexión, descarga esos archivos al repo y cambia las rutas en `index.html`.

## Licencia

MIT
