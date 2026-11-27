-- INSERT/UPDATE para crear presupuestos y cotizaciones desde Astro (staff o legacy_user_id).
BEGIN;

GRANT INSERT, UPDATE, DELETE ON TABLE
  public.budget_plans,
  public.budget_plan_items,
  public.quotes,
  public.quote_items,
  public.quote_templates,
  public.savings_transactions,
  public.users
TO authenticated;

DROP POLICY IF EXISTS crm_insert_budget_plans ON public.budget_plans;
CREATE POLICY crm_insert_budget_plans ON public.budget_plans
  FOR INSERT TO authenticated
  WITH CHECK (public.is_crm_staff() OR created_by IS NOT DISTINCT FROM public.jwt_legacy_user_id());

DROP POLICY IF EXISTS crm_insert_budget_plan_items ON public.budget_plan_items;
CREATE POLICY crm_insert_budget_plan_items ON public.budget_plan_items
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_crm_staff()
    OR EXISTS (
      SELECT 1 FROM public.budget_plans bp
      WHERE bp.id = budget_plan_items.budget_plan_id
        AND bp.created_by IS NOT DISTINCT FROM public.jwt_legacy_user_id()
    )
  );

DROP POLICY IF EXISTS crm_insert_quotes ON public.quotes;
CREATE POLICY crm_insert_quotes ON public.quotes
  FOR INSERT TO authenticated
  WITH CHECK (public.is_crm_staff() OR created_by IS NOT DISTINCT FROM public.jwt_legacy_user_id());

DROP POLICY IF EXISTS crm_insert_quote_items ON public.quote_items;
CREATE POLICY crm_insert_quote_items ON public.quote_items
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_crm_staff()
    OR EXISTS (
      SELECT 1 FROM public.quotes q
      WHERE q.id = quote_items.quote_id
        AND q.created_by IS NOT DISTINCT FROM public.jwt_legacy_user_id()
    )
  );

DROP POLICY IF EXISTS crm_update_budget_plans ON public.budget_plans;
CREATE POLICY crm_update_budget_plans ON public.budget_plans
  FOR UPDATE TO authenticated
  USING (public.is_crm_staff() OR created_by IS NOT DISTINCT FROM public.jwt_legacy_user_id());

DROP POLICY IF EXISTS crm_update_budget_plan_items ON public.budget_plan_items;
CREATE POLICY crm_update_budget_plan_items ON public.budget_plan_items
  FOR UPDATE TO authenticated
  USING (
    public.is_crm_staff()
    OR EXISTS (
      SELECT 1 FROM public.budget_plans bp
      WHERE bp.id = budget_plan_items.budget_plan_id
        AND bp.created_by IS NOT DISTINCT FROM public.jwt_legacy_user_id()
    )
  );

DROP POLICY IF EXISTS crm_delete_budget_plan_items ON public.budget_plan_items;
CREATE POLICY crm_delete_budget_plan_items ON public.budget_plan_items
  FOR DELETE TO authenticated
  USING (
    public.is_crm_staff()
    OR EXISTS (
      SELECT 1 FROM public.budget_plans bp
      WHERE bp.id = budget_plan_items.budget_plan_id
        AND bp.created_by IS NOT DISTINCT FROM public.jwt_legacy_user_id()
    )
  );

DROP POLICY IF EXISTS crm_insert_savings_transactions ON public.savings_transactions;
CREATE POLICY crm_insert_savings_transactions ON public.savings_transactions
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_crm_staff()
    OR EXISTS (
      SELECT 1 FROM public.savings_accounts sa
      WHERE sa.id = savings_transactions.savings_account_id
        AND sa.user_id IS NOT DISTINCT FROM public.jwt_legacy_user_id()
    )
  );

DROP POLICY IF EXISTS crm_insert_quote_templates ON public.quote_templates;
CREATE POLICY crm_insert_quote_templates ON public.quote_templates
  FOR INSERT TO authenticated
  WITH CHECK (public.is_crm_staff() OR user_id IS NOT DISTINCT FROM public.jwt_legacy_user_id());

DROP POLICY IF EXISTS crm_update_quote_templates ON public.quote_templates;
CREATE POLICY crm_update_quote_templates ON public.quote_templates
  FOR UPDATE TO authenticated
  USING (public.is_crm_staff() OR user_id IS NOT DISTINCT FROM public.jwt_legacy_user_id());

DROP POLICY IF EXISTS crm_insert_users ON public.users;
CREATE POLICY crm_insert_users ON public.users
  FOR INSERT TO authenticated
  WITH CHECK (public.is_crm_staff());

DROP POLICY IF EXISTS crm_update_users ON public.users;
CREATE POLICY crm_update_users ON public.users
  FOR UPDATE TO authenticated
  USING (public.is_crm_staff());

COMMIT;