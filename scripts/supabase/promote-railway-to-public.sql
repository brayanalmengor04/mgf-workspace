-- Tras pgloader, los datos quedan en schema "railway" (nombre de la BD MySQL).
-- Este script sustituye datos CRM en public con la copia fresca de railway.

BEGIN;

TRUNCATE TABLE
  public.assistant_messages,
  public.quote_items,
  public.budget_plan_items,
  public.savings_transactions,
  public.assistant_conversations,
  public.quotes,
  public.budget_plans,
  public.calendar_events,
  public.savings_accounts,
  public.user_budget_rules,
  public.budget_item_templates,
  public.quote_templates,
  public.activity_log,
  public.sessions,
  public.password_reset_tokens,
  public.users
RESTART IDENTITY CASCADE;

INSERT INTO public.users SELECT * FROM railway.users;
INSERT INTO public.budget_item_templates SELECT * FROM railway.budget_item_templates;
INSERT INTO public.user_budget_rules SELECT * FROM railway.user_budget_rules;
INSERT INTO public.quote_templates SELECT * FROM railway.quote_templates;
INSERT INTO public.savings_accounts SELECT * FROM railway.savings_accounts;
INSERT INTO public.calendar_events SELECT * FROM railway.calendar_events;
INSERT INTO public.budget_plans SELECT * FROM railway.budget_plans;
INSERT INTO public.quotes SELECT * FROM railway.quotes;
INSERT INTO public.assistant_conversations SELECT * FROM railway.assistant_conversations;
INSERT INTO public.budget_plan_items SELECT * FROM railway.budget_plan_items;
INSERT INTO public.quote_items SELECT * FROM railway.quote_items;
INSERT INTO public.assistant_messages SELECT * FROM railway.assistant_messages;
INSERT INTO public.savings_transactions SELECT * FROM railway.savings_transactions;
INSERT INTO public.activity_log SELECT * FROM railway.activity_log;
INSERT INTO public.sessions SELECT * FROM railway.sessions;
INSERT INTO public.password_reset_tokens SELECT * FROM railway.password_reset_tokens;

DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT
      c.relname AS table_name,
      a.attname AS column_name,
      pg_get_serial_sequence(quote_ident(n.nspname) || '.' || quote_ident(c.relname), a.attname) AS seq
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute a ON a.attrelid = c.oid
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
      AND a.attnum > 0
      AND NOT a.attisdropped
      AND pg_get_serial_sequence(quote_ident(n.nspname) || '.' || quote_ident(c.relname), a.attname) IS NOT NULL
      AND c.relname IN (
        'users', 'budget_plans', 'budget_plan_items', 'budget_item_templates',
        'quotes', 'quote_items', 'quote_templates', 'savings_accounts', 'savings_transactions',
        'assistant_conversations', 'assistant_messages', 'calendar_events', 'activity_log'
      )
  LOOP
    EXECUTE format(
      'SELECT setval(%L, COALESCE((SELECT MAX(%I) FROM public.%I), 1), true)',
      r.seq, r.column_name, r.table_name
    );
  END LOOP;
END $$;

COMMIT;