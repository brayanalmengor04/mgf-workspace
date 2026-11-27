# Spec: migración Laravel → Astro (rama `feature/supabase-postgres-migration`)

Versión de referencia: commits recientes en esta rama (PDF cotizaciones sin footer dev, chatbot Shift+Enter, escaneo presupuesto, auditoría solo Super Admin).  
Backend objetivo: **Supabase Postgres** (`types/supabase-database.types.ts`).  
Auth objetivo: **Supabase Auth** (sustituye sesión Filament/Laravel).

---

## 1. Arquitectura actual (Laravel)

| Capa | Tecnología | Rol |
|------|------------|-----|
| Público | `routes/web.php` + Blade | Landing, SEO, PWA offline |
| Admin CRM | Filament 5 (`/admin`) | CRUD, widgets, calendario, PWA admin |
| Interactivo | Livewire 3 | Chatbot flotante, escaneo presupuesto en dashboard |
| Datos | Eloquent + MySQL (prod) / Postgres Supabase (migración) | 14 modelos, políticas por rol |
| IA | `GeminiService` + jobs en proceso síncrono | Chat y OCR presupuesto |
| PDF | DomPDF + rutas firmadas | Presupuesto y cotización |
| Auditoría | Spatie Activity Log + plugin Filament | Solo Super Admin |

**Roles** (`UserRole`): `super_admin`, `admin`, `provider`.  
**Modo vista**: Super Admin puede “ver como proveedor” (`AdminViewMode`).

---

## 2. Controladores HTTP (toda la API “web” clásica)

Solo hay **5** controladores; casi toda la app vive en Filament/Livewire.

| Controlador | Ruta | Responsabilidad | Equivalente Astro |
|-------------|------|-----------------|-------------------|
| `HomeController` | `GET /` | Landing marketing (`home.blade.php`, SEO) | `apps/web/src/pages/index.astro` |
| `SeoController` | `GET /sitemap.xml` | Sitemap XML desde `config/seo.php` | `src/pages/sitemap.xml.ts` (endpoint) |
| *(view)* | `GET /offline` | Página PWA offline | `src/pages/offline.astro` + service worker |
| `BudgetPdfDownloadController` | `GET /budgets/{id}/pdf` + `signed` | Descarga PDF presupuesto (firma URL Laravel) | Edge/API route: validar JWT/firmas HMAC + generar PDF (ver fase 6) |
| `QuotePdfDownloadController` | `GET /quotes/{id}/pdf` + `signed` | Descarga PDF cotización (sin logo app en esta rama) | Igual que presupuesto |

No hay `api.php` ni REST público: el “backend” del CRM es **Filament + Livewire** en el mismo proceso PHP.

---

## 3. Filament Resources (módulos CRM)

Cada resource ≈ CRUD + tablas + formularios + acciones. Políticas en `app/Policies/*`.

| Resource | Modelo | Funcionalidad principal |
|----------|--------|-------------------------|
| `BudgetPlanResource` | `BudgetPlan` | Presupuestos, ítems, estados de pago, PDF/compartir, wizard, **revisión escaneo IA** (`ReviewBudgetScan`, `CreateBudgetPlan`) |
| `BudgetItemTemplateResource` | `BudgetItemTemplate` | Plantillas de partidas reutilizables |
| `SavingAccountResource` | `SavingsAccount` | Cuentas de ahorro, transacciones (relation manager), metas/gráficos |
| `QuoteResource` | `Quote` | Cotizaciones, ítems, PDF/compartir |
| `QuoteTemplateResource` | `QuoteTemplate` | Plantillas de cotización |
| `UserResource` | `User` | Usuarios, invitación por email, roles |
| `ActivityLogResource` | Activity (Spatie) | Auditoría (**solo Super Admin**) |

---

## 4. Páginas Filament (fuera de resources)

| Página | Vista / comportamiento |
|--------|------------------------|
| `Dashboard` (custom) | **Escritorio CRM**: métricas (`CrmDashboardService`), tendencias, enlace a `/admin`, embebe scan + gráficos (`crm-dashboard.blade.php`) |
| `FinancialCalendar` | Calendario financiero (`calendar_events`) |

---

## 5. Livewire (lógica rica no-REST)

| Componente | Ubicación UI | Responsabilidad |
|------------|--------------|-----------------|
| `ChatbotWidget` | Hook `BODY_END` en todo `/admin` (excepto login) | Conversaciones Gemini, contexto financiero, cache respuestas, acciones (crear borrador presupuesto, compartir, ledger ahorros), historial `assistant_*` |
| `BudgetScanWidget` | Dashboard CRM | Upload imagen → `BudgetScanPipeline` → redirección a revisión Filament |

**Servicios involucrados** (portar a `apps/web/src/server/` o Supabase Edge Functions):

- `GeminiService`, `AssistantConversationService`, `AssistantContextCacheService`, `AssistantResponseCacheService`, `FinancialContextService`
- `BudgetImageExtractionService`, `BudgetScanPipeline`, `BudgetPlanFactory` (si existe)
- `CrmDashboardService`, `BudgetPlanMetricsService`, `FinancialMetricsService`
- `SavingsLedgerService`
- `BudgetPdfService`, `QuotePdfService`, `BudgetShareService`, `QuoteShareService`
- `UserInvitationService`

---

## 6. Modelos y tablas (Supabase `public`)

Alineados con `types/supabase-database.types.ts`:

`users`, `budget_plans`, `budget_plan_items`, `budget_item_templates`, `user_budget_rules`, `savings_accounts`, `savings_transactions`, `quotes`, `quote_items`, `quote_templates`, `assistant_conversations`, `assistant_messages`, `calendar_events`, `activity_log`, más tablas Laravel (`cache`, `jobs`, …) a **deprecar** en Astro.

**RLS**: definir por `user_id` / rol (hoy lo hacen Policies + scopes Eloquent).

---

## 7. Cambios destacados en esta rama (comportamiento a preservar)

1. **Chatbot**: envío con Shift+Enter (multilínea).
2. **PDF cotización**: sin logo de app ni footer “desarrollado por…” (presupuesto mantiene su diseño).
3. **Escaneo presupuesto**: barra de progreso upload vs análisis IA; flujo revisión antes de importar.
4. **UI**: correcciones dark mode en scan; auditoría restringida a Super Admin.
5. **Supabase**: datos migrados vía pgloader; tipos TS generados.

---

## 8. Mapa de migración por fases

### Fase 0 — Monorepo ✅

### Fase 2 — Auth y shell admin ✅ (esta rama)

- Login split hero (mismo look que Filament login)
- Supabase `signInWithPassword` / registro
- Shell con grupos de navegación CRM
- Dashboard con conteos Supabase
- Código Laravel retirado; app en `apps/web/`

### Fase 0 — Monorepo (histórico)

- `docs/spec-laravel-to-astro.md` (este archivo)
- `apps/web/` — Astro + TypeScript + Supabase client
- `types/supabase-database.types.ts` compartido
- Laravel **sigue** en raíz hasta completar Fase 5

### Fase 1 — Público

- `/`, `/sitemap.xml`, `/offline` → Astro
- Assets de marca en `apps/web/public/`

### Fase 2 — Auth y shell admin

- Supabase Auth (email/password, reset)
- Layout `/app/*`, guard de sesión, perfil `users` (rol en tabla o `app_metadata`)
- Sustituir Filament login

### Fase 3 — Módulo presupuesto

- Listado/detalle/CRUD presupuestos + plantillas
- Escaneo imagen (API route + Gemini)
- Revisión importación (equivalente `ReviewBudgetScan`)

### Fase 4 — Ahorros y cotizaciones

- Cuentas, transacciones, ledger
- Cotizaciones + plantillas
- Widgets → componentes Astro + ECharts (ya en deps raíz)

### Fase 5 — Chatbot y dashboard

- Portar `ChatbotWidget` → isla React/Vue o Astro islands
- `CrmDashboardService` → queries Supabase agregadas

### Fase 6 — PDF, compartir, auditoría

- PDF: librería JS o microservicio; URLs firmadas con secret (reemplazar `signed` Laravel)
- Activity log: lectura solo super_admin

### Fase 7 — Retirar Laravel

- Eliminar `app/`, `routes/`, Filament, Livewire, `composer.json` CRM
- Railway/CI apunta a build Astro + variables Supabase
- Jobs/cola: Supabase Edge Functions o cron externo si hace falta

---

## 9. Matriz controlador/servicio → destino Astro

| Origen Laravel | Destino sugerido |
|----------------|------------------|
| `HomeController` | `pages/index.astro` |
| `SeoController` | `pages/sitemap.xml.ts` |
| `*PdfDownloadController` | `pages/api/budgets/[id]/pdf.ts` con verificación firma |
| Filament Resources | Rutas `pages/app/budgets/...` + `src/lib/db/*.ts` |
| `ChatbotWidget` | `components/Chatbot.tsx` + `api/chat.ts` |
| `BudgetScanWidget` | `components/BudgetScan.tsx` + `api/budgets/scan.ts` |
| Policies | RLS + helpers `src/lib/auth/roles.ts` |
| `GeminiService` | `src/server/gemini.ts` (solo server) |

---

## 10. Variables de entorno Astro (`apps/web/.env.example`)

```
PUBLIC_SUPABASE_URL=
PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=   # solo server / CI
GEMINI_API_KEY=              # solo server
PDF_SIGNING_SECRET=          # sustituto APP_KEY para enlaces firmados
```

---

## 11. Criterios de “hecho” por módulo

- Paridad funcional con Filament para el rol proveedor
- Super Admin: datos globales + auditoría + vista proveedor
- Tests manuales checklist por resource
- Sin regresión PDF cotización (sin footer dev)
- Despliegue preview (Netlify/Railway static) apuntando a Supabase

---

## 12. Próximo paso inmediato

1. `just astro-dev` — landing en Astro.
2. Completar Fase 2 (login Supabase + redirect a `/app`).
3. Primer CRUD: listado `budget_plans` con RLS.