# Despliegue QUOTIX (Astro + Supabase)

## ¿Netlify o Railway?

| | **Railway** (recomendado hoy) | **Netlify** |
|---|---|---|
| Modo | `output: 'server'` + Node (`@astrojs/node`) | Cambiar a `@astrojs/netlify` |
| PDF (Playwright) | Chromium en el contenedor | Limitado en Functions; mejor servicio aparte |
| Secrets | Variables de entorno del servicio | Netlify UI |
| CI actual | `railway-deploy.yml` apunta a **Laravel** en `main` | No configurado |

**Recomendación:** Nuevo servicio en **Railway** (`quotix-web`) con `apps/web/Dockerfile`. Laravel en `main` sigue en el servicio actual hasta el corte.

### Netlify (si lo prefieres)

1. `cd apps/web && npx astro add netlify`
2. Variables en Netlify: `PUBLIC_SUPABASE_*`, `GEMINI_API_KEY` (solo en build/runtime server), `PUBLIC_SITE_URL`
3. Deploy previews por PR; producción en rama `main` o `feature/supabase-postgres-migration`
4. **PDF:** valorar desactivar Playwright en Netlify o usar `?format=html` + imprimir

## GitHub Actions

- `.github/workflows/railway-deploy.yml` — Laravel en push a `main` (legacy).
- `.github/workflows/astro-railway-deploy.yml` — Astro QUOTIX en push a la rama de migración.

Secrets en GitHub → **Settings → Secrets**:

- `RAILWAY_TOKEN` (ya usado)
- Opcional: `RAILWAY_SERVICE_ID_QUOTIX` para el servicio Node

## Variables de producción (Astro)

```
PUBLIC_SUPABASE_URL=
PUBLIC_SUPABASE_ANON_KEY=
PUBLIC_APP_BRAND=QUOTIX
PUBLIC_SITE_URL=https://tu-dominio
GEMINI_API_KEY=
GEMINI_MODEL=
```

Site URL en Supabase Auth debe coincidir con `PUBLIC_SITE_URL`.

## Subir la rama `feature/supabase-postgres-migration`

```powershell
git add apps/ docs/ scripts/ supabase/ types/ .github/workflows/astro-railway-deploy.yml apps/web/Dockerfile
git status   # revisar (hay muchos borrados Laravel si quieres commit de migración completa)
git commit -m "feat(quotix): Astro CRM, Supabase y despliegue"
git push -u origin feature/supabase-postgres-migration
```

Si quieres **liberar** un proyecto en Netlify/Railway viejo, en Railway: Settings → Delete service (solo cuando el nuevo servicio responda). En Netlify: Site settings → Delete site.