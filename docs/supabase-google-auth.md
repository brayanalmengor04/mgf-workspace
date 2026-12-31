# Google Sign-In (lista de `public.users`)

Automatización con **Supabase CLI**. Solo un paso manual: crear el cliente OAuth en Google Cloud.

## Qué hace el CLI

| Paso | Comando / recurso |
|------|-------------------|
| Funciones SQL + trigger | `supabase db push --remote` → `supabase/migrations/*_crm_google_auth_hooks.sql` |
| Secretos Google | `supabase secrets set` (`GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`) |
| Hooks + proveedor Google + redirect URLs | `supabase config push` → `supabase/config.jsonc` |

## 1. Google Cloud (manual, ~10 min)

1. [Google Auth Platform](https://console.cloud.google.com/auth/overview) → proyecto → **Audience** (External; en prueba, agrega testers).
2. **Clients** → Create → **Web application**:
   - **Authorized JavaScript origins:** `https://quotixpa.netlify.app`, `http://localhost:4321`
   - **Authorized redirect URIs:** `https://nqhemnljkaggjrhhiyvq.supabase.co/auth/v1/callback`
3. Copia **Client ID** y **Client secret**.

## 2. Variables locales

En `.env.supabase` (gitignored):

```env
GOOGLE_OAUTH_CLIENT_ID=tu-client-id.apps.googleusercontent.com
GOOGLE_OAUTH_CLIENT_SECRET=GOCSPX-...
```

## 3. Aplicar en producción

```powershell
npx supabase login          # si hace falta
just supabase-setup         # link al proyecto nqhemnljkaggjrhhiyvq
just supabase-google-auth
```

Equivale a:

```powershell
.\scripts\supabase\apply-google-auth.ps1
```

## 4. Frontend

Tras la config remota, agrega el botón **Continuar con Google** en `LoginForm` (`signInWithOAuth` con `redirectTo: …/app/login`). El CLI no toca Astro.

## Flujo de acceso

1. Usuario elige cuenta Google.
2. Hook **before-user-created**: solo deja crear cuenta si el correo existe en `public.users` con `is_active = true`.
3. Trigger en `auth.users`: copia `role` y `legacy_user_id` al `app_metadata`.
4. Hook **custom-access-token**: en cada login/refresh valida que el correo siga activo en `public.users`.

Usuarios creados por **Usuarios** en el panel (API admin) no pasan por el hook de signup; siguen usando correo/contraseña o pueden vincular Google si el correo coincide.

## “Ir a nqhemnljkaggjrhhiyvq.supabase.co” (Google)

Eso **no es un error**: OAuth de Supabase pasa por `*.supabase.co`. Google avisa antes de redirigir. Después del login **vuelves a Quotix** (`https://quotixpa.netlify.app/app/login` → dashboard).

### Gratis (mejorar la pantalla de Google)

En **Google Cloud → Branding** (Pantalla de consentimiento):

| Campo | Valor |
|--------|--------|
| Nombre de la aplicación | **Quotix** |
| Correo de asistencia | tu correo |
| Página principal | `https://quotixpa.netlify.app` |
| Política de privacidad / Términos | opcional pero recomendable (misma URL o página en tu sitio) |
| Logo | marca Quotix (cuadrado, ayuda a reconocimiento) |

Sigue pudiendo aparecer el dominio técnico `supabase.co` en algún aviso; el nombre **Quotix** es lo que el usuario ve como app.

### Quitar `nqhemnljkaggjrhhiyvq` (dominio propio en Auth)

Requiere **Supabase Pro** (o superior):

1. **Subdominio vanity** (ej. `quotix.supabase.co`) — CLI `supabase vanity-subdomains activate …`
2. O **dominio propio** (ej. `api.tudominio.com`) — DNS CNAME + `supabase domains create/activate`

Luego en **Google OAuth**, agrega **otro** redirect (además del actual):

`https://quotix.supabase.co/auth/v1/callback`  
(o `https://api.tudominio.com/auth/v1/callback`)

Y en Netlify/GitHub secrets cambia `PUBLIC_SUPABASE_URL` a ese dominio.

## Comandos útiles

```powershell
just supabase-query "select email, role, is_active from public.users order by id"
npx supabase config diff --remote
npx supabase secrets list
```