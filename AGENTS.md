# Notas técnicas del proyecto

## Flujo de trabajo

```bash
git add src/ public/
git commit -m "tipo: descripción"
git push
```

No commitear `.next/`, `node_modules/` ni archivos `.env`.

## Build y despliegue

```bash
npm run build
npx vercel --prod
```

## Tecnologías

- Next.js 14 (App Router)
- Dexie.js (IndexedDB)
- Zustand (estado global)
- Tailwind v4 (`@import "tailwindcss"`)
- ZXing (`@zxing/library` v0.23, import dinámico)
- Chart.js (dashboard)

## Scanner

- `src/components/scanner/BarcodeScanner.tsx` — cámara + ZXing, import dinámico.
- `src/app/scanner/page.tsx` — orquestador (busca local → web → redirige).
- ZXing se carga bajo demanda (`import('@zxing/library')`), no entra en el bundle inicial.

## API

- `/api/buscar` — VTEX intelligent search + Coto Constructor.io.

## Configuración

- Variables de entorno y alta del primer administrador: ver `README.md`.
- El super-admin se define solo con `SUPER_ADMIN_EMAIL`; no hay valores por
  defecto en el código.
