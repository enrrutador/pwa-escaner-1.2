# StockMaster

Sistema de inventario para comercios, pensado para el teléfono: escaneo de
códigos de barras con la cámara, control de stock por ubicaciones (salón,
depósito, góndolas, estantes), importación y exportación de planillas Excel,
alertas de stock bajo y un panel de administración multi-cliente con
suscripciones.

La app es *offline-first*: los datos de inventario viven en el dispositivo
(IndexedDB) y las cuentas de usuario, clientes y sesiones se guardan en una
base Redis en la nube (Upstash / Vercel KV).

## Stack

- **Next.js 14** (App Router) + React 18 + TypeScript
- **Dexie.js** (IndexedDB) para los datos locales por cliente
- **Upstash Redis** (Vercel KV) para usuarios, clientes y sesiones del servidor
- **Zustand** (estado global), **Tailwind CSS v4** (estilos)
- **ZXing** (escaneo de códigos de barras, carga dinámica)
- **Chart.js** (gráficos del panel), **SheetJS/xlsx** (importar/exportar Excel)
- **bcryptjs** (hash de contraseñas, costo 12), **Zod** (validación)

## Instalación

Requisitos: Node.js 18+ y una base Upstash Redis (el plan gratuito alcanza).

```bash
npm install
```

Configurá las variables de entorno (ver la tabla siguiente) en `.env.local`
para desarrollo o en el panel de tu plataforma de despliegue (p. ej. Vercel).

```bash
npm run dev     # desarrollo
npm run build   # compilación de producción
npm run start   # servidor de producción
```

## Variables de entorno

| Variable | Obligatoria | Para qué sirve |
|---|---|---|
| `KV_REST_API_URL` | Sí | URL REST de la base Upstash Redis donde viven usuarios, clientes y sesiones. En Vercel se completa sola al conectar un KV Store al proyecto. |
| `KV_REST_API_TOKEN` | Sí | Token de escritura de esa base. Es un secreto: nunca lo subas al repositorio. |
| `SESSION_SECRET` | Recomendada | Secreto con el que se firman las cookies de sesión (HMAC-SHA256). Si no se define, se usa `KV_REST_API_TOKEN`; si no hay ninguno de los dos, la app no arranca. |
| `SUPER_ADMIN_EMAIL` | Sí, para administrar | Correo de la cuenta administradora principal (super-admin). Define quién puede entrar al panel `/admin` y gestionar clientes y usuarios. **No hay ningún valor por defecto en el código**: si la variable no está, no existe super-admin. |
| `CONSTRUCTOR_KEY` | No | Clave de Constructor.io para el autocompletado de productos de Coto en `/api/buscar`. Sin ella, esa fuente se omite y el resto de las fuentes sigue funcionando. |

## Crear el primer administrador

La pantalla de ingreso de administración es `/admin/login` y pide **solo la
contraseña**: la cuenta a la que corresponde es la definida en
`SUPER_ADMIN_EMAIL`. Para crear esa cuenta la primera vez (o en una base
nueva), con las variables `KV_REST_API_URL` y `KV_REST_API_TOKEN` cargadas:

```bash
SUPER_ADMIN_EMAIL=admin@tudominio.com ADMIN_PASSWORD='una-clave-larga' \
  node scripts/seed-admin.mjs
```

El script crea el usuario con rol `admin` y su contraseña con hash bcrypt.
Si el usuario ya existe, no lo modifica. El nombre visible se puede fijar
con `ADMIN_NAME` (por defecto, «Administrador»).

Para restablecer la contraseña de cualquier usuario desde el servidor:

```bash
KV_REST_API_URL=... KV_REST_API_TOKEN=... \
  node scripts/update-password.mjs correo@ejemplo.com nueva-clave
```

Esto además invalida la sesión activa de ese usuario.

## Uso básico

- Los usuarios comunes ingresan en `/login` con correo y contraseña.
- Cada usuario queda vinculado a un dispositivo; el administrador puede
  liberarlo desde el panel si cambia de equipo.
- El panel `/admin` (solo super-admin) gestiona clientes (tenants), sus
  usuarios, planes y vencimientos de suscripción.

## Licencia

Software propietario. Ver [LICENSE](LICENSE): el uso, la copia y la
redistribución se rigen por los términos del acuerdo de compra.
