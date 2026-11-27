# Desplegar QUOTIX (Astro) en Netlify

## Qué necesitas

### 1. Cuenta y sitio Netlify

1. [netlify.com](https://www.netlify.com) → **Add new site**.
2. Opción A: **Import from Git** (GitHub) y apunta al repo `mgf-workspace`, rama `feature/supabase-postgres-migration` (Netlify lee `netlify.toml` en la raíz).
   - **Build settings (UI)**: deja que `netlify.toml` mande, o pon **Base directory** = `apps/web`, **Build** = `npm ci && npm run build`, **Publish** = `dist`. No uses publish `apps/web/dist` desde la raíz del repo (rompe SSR → 404).
3. Opción B (recomendada si ya usas Actions): sitio vacío **Deploy manually** → copia el **Site ID** (`Site configuration → General`).

### 2. Secrets en GitHub (`Settings → Secrets and variables → Actions`)

| Secret | Uso |
|--------|-----|
| `NETLIFY_AUTH_TOKEN` | [Personal access token](https://app.netlify.com/user/applications#personal-access-tokens) con deploy |
| `NETLIFY_SITE_ID` | ID del sitio (ej. `a1b2c3d4-...`) |
| `PUBLIC_SUPABASE_URL` | Mismo que local |
| `PUBLIC_SUPABASE_ANON_KEY` | Anon key Supabase |
| `NETLIFY_PUBLIC_SITE_URL` | URL final del sitio, ej. `https://quotix.netlify.app` |
| `GEMINI_API_KEY` | Chatbot / escaneo (opcional en build, obligatorio en runtime) |
| `GEMINI_MODEL` | ej. `gemini-2.0-flash` |

El workflow [`.github/workflows/netlify-deploy.yml`](../.github/workflows/netlify-deploy.yml) hace **build + deploy** en cada push a `feature/supabase-postgres-migration` o `main` (solo si cambian `apps/web`, `types`, `netlify.toml`).

### 3. Variables en Netlify (runtime)

En **Site configuration → Environment variables**, define las mismas claves (sobre todo las `PUBLIC_*` y `GEMINI_*`). Así las funciones SSR las reciben en producción aunque el deploy venga por Actions.

### 4. Supabase Auth

En Supabase → **Authentication → URL configuration**:

- **Site URL** = tu URL Netlify (`NETLIFY_PUBLIC_SITE_URL`)
- **Redirect URLs** = `https://tu-sitio.netlify.app/**` y `https://tu-sitio.netlify.app/app/reset-password`

### 5. Build local (probar adaptador Netlify)

```powershell
cd apps/web
$env:NETLIFY='true'
npm run build
```

En local sigues con `npm run dev` sin `NETLIFY` (adaptador **Node**).

## PDF en Netlify

La generación con **Playwright/Chromium** suele fallar en serverless (tamaño y tiempo). La API ya hace **fallback a HTML** (`X-Pdf-Fallback: 1`). Para PDF binario estable en prod, más adelante: servicio dedicado o `@sparticuz/chromium`.

## Conectar solo Netlify (sin GitHub Actions)

Si prefieres que Netlify construya al hacer push sin Action:

- Deja el repo conectado en Netlify.
- `netlify.toml` en la raíz ya define `command` y `publish`.
- Añade las variables de entorno en el panel Netlify.
- Desactiva o no uses el workflow si no quieres doble deploy.

## Liberar un sitio viejo

En **Site settings → General → Delete site** (solo cuando el nuevo sitio esté probado).