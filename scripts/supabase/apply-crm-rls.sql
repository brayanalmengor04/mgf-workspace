-- Permisos + RLS mínimo para QUOTIX (Astro + Supabase Auth con legacy_user_id en app_metadata).
-- Idempotente: se puede volver a ejecutar.

BEGIN;

CREATE OR REPLACE FUNCTION public.jwt_legacy_user_id()
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT NULLIF(TRIM(auth.jwt() -> 'app_metadata' ->> 'legacy_user_id'), '')::bigint;
$$;

CREATE OR REPLACE FUNCTION public.jwt_app_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', '');
$$;

CREATE OR REPLACE FUNCTION public.is_crm_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.jwt_app_role() IN ('super_admin', 'admin');
$$;

GRANT USAGE ON SCHEMA public TO authenticated;

GRANT SELECT ON TABLE
  public.budget_plans,
  public.budget_plan_items,
  public.budget_item_templates,
  public.user_budget_rules,
  public.quotes,
  public.quote_items,
  public.quote_templates,
  public.savings_accounts,
  public.savings_transactions,
  public.calendar_events,
  public.users,
  public.assistant_conversations,
  public.assistant_messages
TO authenticated;

-- --- budget_plans
ALTER TABLE public.budget_plans ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS crm_select_budget_plans ON public.budget_plans;
CREATE POLICY crm_select_budget_plans ON public.budget_plans
  FOR SELECT TO authenticated
  USING (
    public.is_crm_staff()
    OR created_by IS NOT DISTINCT FROM public.jwt_legacy_user_id()
  );

-- --- budget_plan_items
ALTER TABLE public.budget_plan_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS crm_select_budget_plan_items ON public.budget_plan_items;
CREATE POLICY crm_select_budget_plan_items ON public.budget_plan_items
  FOR SELECT TO authenticated
  USING (
    public.is_crm_staff()
    OR EXISTS (
      SELECT 1 FROM public.budget_plans bp
      WHERE bp.id = budget_plan_items.budget_plan_id
        AND bp.created_by IS NOT DISTINCT FROM public.jwt_legacy_user_id()
    )
  );

-- --- plantillas / reglas (lectura para staff y dueño vía items)
ALTER TABLE public.budget_item_templates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS crm_select_budget_item_templates ON public.budget_item_templates;
CREATE POLICY crm_select_budget_item_templates ON public.budget_item_templates
  FOR SELECT TO authenticated
  USING (public.is_crm_staff() OR user_id IS NOT DISTINCT FROM public.jwt_legacy_user_id());

ALTER TABLE public.user_budget_rules ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS crm_select_user_budget_rules ON public.user_budget_rules;
CREATE POLICY crm_select_user_budget_rules ON public.user_budget_rules
  FOR SELECT TO authenticated
  USING (public.is_crm_staff() OR user_id IS NOT DISTINCT FROM public.jwt_legacy_user_id());

-- --- quotes
ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS crm_select_quotes ON public.quotes;
CREATE POLICY crm_select_quotes ON public.quotes
  FOR SELECT TO authenticated
  USING (
    public.is_crm_staff()
    OR created_by IS NOT DISTINCT FROM public.jwt_legacy_user_id()
  );

ALTER TABLE public.quote_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS crm_select_quote_items ON public.quote_items;
CREATE POLICY crm_select_quote_items ON public.quote_items
  FOR SELECT TO authenticated
  USING (
    public.is_crm_staff()
    OR EXISTS (
      SELECT 1 FROM public.quotes q
      WHERE q.id = quote_items.quote_id
        AND q.created_by IS NOT DISTINCT FROM public.jwt_legacy_user_id()
    )
  );

ALTER TABLE public.quote_templates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS crm_select_quote_templates ON public.quote_templates;
CREATE POLICY crm_select_quote_templates ON public.quote_templates
  FOR SELECT TO authenticated
  USING (public.is_crm_staff() OR user_id IS NOT DISTINCT FROM public.jwt_legacy_user_id());

-- --- savings
ALTER TABLE public.savings_accounts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS crm_select_savings_accounts ON public.savings_accounts;
CREATE POLICY crm_select_savings_accounts ON public.savings_accounts
  FOR SELECT TO authenticated
  USING (
    public.is_crm_staff()
    OR user_id IS NOT DISTINCT FROM public.jwt_legacy_user_id()
  );

ALTER TABLE public.savings_transactions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS crm_select_savings_transactions ON public.savings_transactions;
CREATE POLICY crm_select_savings_transactions ON public.savings_transactions
  FOR SELECT TO authenticated
  USING (
    public.is_crm_staff()
    OR EXISTS (
      SELECT 1 FROM public.savings_accounts sa
      WHERE sa.id = savings_transactions.savings_account_id
        AND sa.user_id IS NOT DISTINCT FROM public.jwt_legacy_user_id()
    )
  );

-- --- calendario
ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS crm_select_calendar_events ON public.calendar_events;
CREATE POLICY crm_select_calendar_events ON public.calendar_events
  FOR SELECT TO authenticated
  USING (public.is_crm_staff() OR user_id IS NOT DISTINCT FROM public.jwt_legacy_user_id());

-- --- usuarios (perfil)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS crm_select_users ON public.users;
CREATE POLICY crm_select_users ON public.users
  FOR SELECT TO authenticated
  USING (
    public.is_crm_staff()
    OR id IS NOT DISTINCT FROM public.jwt_legacy_user_id()
  );

-- --- asistente
ALTER TABLE public.assistant_conversations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS crm_select_assistant_conversations ON public.assistant_conversations;
CREATE POLICY crm_select_assistant_conversations ON public.assistant_conversations
  FOR SELECT TO authenticated
  USING (public.is_crm_staff() OR user_id IS NOT DISTINCT FROM public.jwt_legacy_user_id());

ALTER TABLE public.assistant_messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS crm_select_assistant_messages ON public.assistant_messages;
CREATE POLICY crm_select_assistant_messages ON public.assistant_messages
  FOR SELECT TO authenticated
  USING (
    public.is_crm_staff()
    OR EXISTS (
      SELECT 1 FROM public.assistant_conversations c
      WHERE c.id = assistant_messages.conversation_id
        AND c.user_id IS NOT DISTINCT FROM public.jwt_legacy_user_id()
    )
  );

COMMIT;