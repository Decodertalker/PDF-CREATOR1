# Taller PDF

Editor de PDF que corre 100 % en el navegador (nada se sube a ningún servidor).

- **Editar:** texto, resaltar, rectángulos, tachar, lápiz, deshacer.
- **Diseñar:** paleta de colores, tamaño de texto, grosor, tema claro/oscuro.
- **Páginas:** girar, mover, eliminar y unir PDF.
- **Convertir:** PDF → PNG (página o .zip), PDF → texto, imágenes → PDF, texto → PDF.

Estilo, colores y animaciones inspirados en la app Android Claro GT.

## Publicar en GitHub Pages

1. Crea un repositorio nuevo en GitHub y sube estos archivos a la rama `main`.
2. Ve a **Settings → Pages**.
3. En **Source** elige **GitHub Actions** (usa `.github/workflows/pages.yml`).
   - Alternativa sin Actions: **Deploy from a branch** → `main` → carpeta `/ (root)`.
4. Espera 1–2 minutos. La página quedará en `https://TU-USUARIO.github.io/NOMBRE-DEL-REPO/`.

## Dependencias (por CDN, sin instalar nada)

pdf-lib 1.17.1, pdf.js 3.11.174, JSZip 3.10.1 (cdnjs) y la fuente Figtree (Google Fonts).
Para uso sin conexión, descarga esos archivos al repo y cambia las rutas en `index.html`.

## Licencia

MIT
