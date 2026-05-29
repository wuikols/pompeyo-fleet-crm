# Despliegue en Vercel + Neon

Guía paso a paso para llevar este CRM a producción (marcha blanca) en
**Vercel** con base de datos **Postgres en Neon**.

> Estado actual: el repo local tiene un commit con todo el trabajo de Mayo
> 2026 + los cambios necesarios para Vercel. Falta crear el repo remoto,
> aprovisionar Neon y conectar Vercel.

---

## 1) Crear el repo en GitHub

Opción A — con `gh` CLI (si lo instalas: `winget install GitHub.cli`):

```powershell
gh auth login
gh repo create pompeyo-fleet-crm --private --source . --remote origin --push
```

Opción B — manual:

1. En github.com → **New repository** → nombre `pompeyo-fleet-crm`, privado, **sin** README/license.
2. En esta carpeta:

```powershell
git remote add origin https://github.com/<TU_USUARIO>/pompeyo-fleet-crm.git
git branch -M main
git push -u origin main
```

> Si el remoto rechaza el push por proteger `master`, renombra la rama local a `main` con el comando anterior.

---

## 2) Crear la base de datos en Neon

1. Cuenta en [neon.tech](https://neon.tech) → **New Project** → región **AWS US East 1** (la más cercana a Vercel US).
2. Nombre del proyecto: `pompeyo-fleet-crm`.
3. En **Connection Details** copia las dos strings:
   - **Pooled connection** → para `DATABASE_URL` (uso en runtime serverless)
   - **Direct connection** → para `DIRECT_URL` (uso en migraciones)
4. Asegúrate que ambas incluyan `?sslmode=require`.

---

## 3) Aplicar el schema y sembrar datos (una sola vez, desde local)

Configura tu `.env` local con las strings de Neon:

```env
DATABASE_URL="postgresql://...?sslmode=require&pgbouncer=true&connect_timeout=15"
DIRECT_URL="postgresql://...?sslmode=require"
```

Luego, en PowerShell:

```powershell
# 1. Crear las tablas (primera vez)
npx prisma db push

# 2. Sembrar usuarios + Lugamed + carteras + dropdowns
npm run seed

# 3. Sembrar los 81.611 vehículos SII + 47 equipamientos
#    (este snapshot no está en Git — debe existir en prisma/seed-data/vehicles-snapshot.json)
npm run seed:vehicles
```

> El paso 3 puede tardar **5-10 minutos** según la latencia a Neon. Es
> normal. Hazlo una sola vez antes del primer deploy.

> Si quieres regenerar el snapshot desde el `dev.db` actual antes de
> apuntar a Neon: `npm run db:dump` (re-crea
> `prisma/seed-data/snapshot.json` y `vehicles-snapshot.json`).

---

## 4) Crear el proyecto en Vercel

1. [vercel.com/new](https://vercel.com/new) → **Import** del repo `pompeyo-fleet-crm`.
2. Framework: **Next.js** (auto-detectado).
3. Build & Output Settings: dejar valores por defecto (el `package.json` ya
   tiene `"build": "prisma generate && next build"`).
4. **Environment Variables** (Production + Preview + Development):
   - `DATABASE_URL` → Pooled connection de Neon
   - `DIRECT_URL` → Direct connection de Neon
   - `NEXTAUTH_SECRET` → cualquier string aleatorio largo (`openssl rand -hex 32`)
   - `NEXTAUTH_URL` → `https://<tu-proyecto>.vercel.app` (lo sabrás tras el primer deploy)
5. **Deploy**.

> En el **primer deploy**, Vercel hará `npm install` → `prisma generate` → `next build`. Si todo está bien, te dará una URL `https://pompeyo-fleet-crm-xxx.vercel.app`.

---

## 5) Verificación post-deploy

Una vez arriba, prueba:

1. Abrir la URL → debe redirigir a `/login`.
2. Login con uno de los 3 usuarios sembrados (contraseña `Pompeyo2026`):
   - `maykol.ardiles@pompeyo.cl` (Administrador)
   - `felipe.gallardo@pompeyo.cl` (Vendedor)
   - `manuel.urzua@pompeyo.cl` (Jefatura, todos los permisos)
3. Dashboard debería mostrar tarjetas + gráfico Forecast (sin datos por ahora).
4. **Clientes** → Lugamed S.A debe estar listado.
5. **Configuración → Carteras** → Q1, Q2, Q3, Q4 deben aparecer.
6. **Configuración → Vehículos SII** → ver contador 81.611 vehículos.
7. **Cotizaciones** → al editar una, el selector de vehículos debería poblar marcas/modelos.

---

## 6) Cambios futuros del schema

Cuando agregues modelos o campos a `prisma/schema.prisma`:

```powershell
# Local — genera migración
npx prisma migrate dev --name "descripcion-corta"

# Commit + push
git add prisma/migrations && git commit -m "db: <descripcion>" && git push
```

Vercel ejecutará la migración automáticamente en el siguiente deploy si
ajustas `build` a `"prisma migrate deploy && prisma generate && next build"`.

> Hasta entonces, el flujo `npm run db:push` desde local también sirve
> para aplicar cambios directos (sin generar migraciones formales). Útil
> en marcha blanca.

---

## 7) Limitaciones conocidas en Vercel

- **Generación de PDF server-side de Minutas:** el endpoint
  `/api/minutas/[id]/pdf` usa Playwright → no funciona en Vercel
  serverless. Ya hay fallback automático al **diálogo de impresión del
  navegador** (Guardar como PDF). Si se requiere PDF puro
  server-side, hay que migrar a `@sparticuz/chromium-min` o un servicio
  externo (Browserless, PDFShift).
- **Import de `liv2026.xlsx` desde la UI Admin:** 81K filas pueden
  exceder el timeout de 60s (plan Hobby). En Pro hay 300s y `maxDuration =
  300` ya está configurado. Si se necesita refrescar en Hobby, hacerlo
  con `npm run seed:vehicles` desde local.
- **Connection pooling:** ya configurado vía `DATABASE_URL` con
  `pgbouncer=true`. Las queries Prisma con transacciones interactivas
  requieren `DIRECT_URL` (ya configurado).

---

## 8) Resumen de archivos clave

| Archivo                                     | Propósito                                                  |
| ------------------------------------------- | ---------------------------------------------------------- |
| `prisma/schema.prisma`                      | Schema Postgres                                            |
| `prisma/seed.ts`                            | Seed idempotente desde snapshot.json                       |
| `prisma/seed-data/snapshot.json`            | 3 users + Lugamed + carteras + dropdowns (en Git)          |
| `prisma/seed-data/vehicles-snapshot.json`   | 81K vehículos SII (NO en Git, 28 MB)                       |
| `prisma/seed-data/equipment-snapshot.json`  | 47 equipamientos (en Git, 6 KB)                            |
| `scripts/dump-snapshot.ts`                  | Vuelca dev.db → snapshots JSON                             |
| `scripts/seed-vehicles.ts`                  | Carga vehicles-snapshot.json en Postgres                   |
| `.env.example`                              | Plantilla de variables de entorno                          |
| `package.json`                              | Scripts `build`, `postinstall`, `seed`, `seed:vehicles`    |

---

## 9) ⚠️ ChatBot WhatsApp (whatsapp-web.js) — requiere host persistente

El módulo de chat de la ficha del cliente puede vincularse a WhatsApp real mediante
`whatsapp-web.js` (Puppeteer), **sin proveedores externos**. Esto impone una restricción:

- **NO funciona en Vercel (serverless):** `whatsapp-web.js` necesita un proceso Node
  persistente y sistema de archivos para la sesión (`LocalAuth`, carpeta `.wwebjs_auth/`).
  En Vercel las funciones son efímeras y sin estado, por lo que la conexión QR se perdería.
- **Dónde sí corre:** `next dev` local o un host persistente (VPS, Render, Railway, Fly.io,
  un contenedor con Node siempre activo). Ese host necesita las dependencias de Chromium
  que Puppeteer descarga.
- **Si despliegas el frontend en Vercel:** deja el resto de la app en Vercel y omite/oculta
  la vinculación WhatsApp, o levanta la app completa en un host persistente.
- Variables relevantes: `OPENROUTER_API_KEY` (respuesta IA) y, opcionalmente, las de Pusher
  (`PUSHER_APP_ID`, `NEXT_PUBLIC_PUSHER_KEY`, `PUSHER_SECRET`, `NEXT_PUBLIC_PUSHER_CLUSTER`)
  para tiempo real; sin Pusher el chat usa polling.
- La conexión WhatsApp es **única y compartida** (modelo `WhatsAppConnection`): se vincula
  desde Configuración → Mi Perfil y queda visible para todos los usuarios.
- Añade `.wwebjs_auth/` y `.wwebjs_cache/` a `.gitignore` (sesión local de WhatsApp).
