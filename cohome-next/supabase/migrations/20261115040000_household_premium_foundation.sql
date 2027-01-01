-- ============================================================
-- COHOME: HOUSEHOLD PREMIUM FOUNDATION
-- One subscription per household.
-- Existing households receive a pending trial until launch.
-- No trial countdown begins during development.
-- ============================================================

-- 1. Private launch configuration.
-- Only privileged database operations can access this table.
CREATE TABLE IF NOT EXISTS public.premium_launch_config (
  id boolean PRIMARY KEY DEFAULT true CHECK (id = true),
  launch_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.premium_launch_config (id, launch_at)
VALUES (true, NULL)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.premium_launch_config ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.premium_launch_config
FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public.premium_launch_config TO service_role;


-- 2. One subscription entitlement per household.
CREATE TABLE IF NOT EXISTS public.household_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  household_id uuid NOT NULL UNIQUE
    REFERENCES public.households(id) ON DELETE CASCADE,

  plan text NOT NULL DEFAULT 'premium'
    CHECK (plan IN ('free', 'premium')),

  status text NOT NULL DEFAULT 'pending_trial'
    CHECK (status IN (
      'pending_trial',
      'trialing',
      'active',
      'past_due',
      'canceled',
      'expired'
    )),

  trial_started_at timestamptz,
  trial_ends_at timestamptz,

  current_period_ends_at timestamptz,

  provider text,
  provider_customer_id text,
  provider_subscription_id text,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT household_subscriptions_trial_dates_check
    CHECK (
      trial_ends_at IS NULL
      OR (
        trial_started_at IS NOT NULL
        AND trial_ends_at > trial_started_at
      )
    )
);

CREATE INDEX IF NOT EXISTS household_subscriptions_status_idx
ON public.household_subscriptions (status);

ALTER TABLE public.household_subscriptions ENABLE ROW LEVEL SECURITY;

-- Household members can read their household's subscription.
-- No client-side INSERT, UPDATE, or DELETE policies are created.
DROP POLICY IF EXISTS
  "Members can view household subscription"
ON public.household_subscriptions;

CREATE POLICY "Members can view household subscription"
ON public.household_subscriptions
FOR SELECT
TO authenticated
USING (public.is_household_member(household_id));

GRANT SELECT ON public.household_subscriptions TO authenticated;
REVOKE INSERT, UPDATE, DELETE
ON public.household_subscriptions
FROM anon, authenticated;


-- 3. Existing households receive a pending trial.
-- This deliberately does not start their 14-day countdown.
INSERT INTO public.household_subscriptions (
  household_id,
  plan,
  status
)
SELECT
  h.id,
  'premium',
  'pending_trial'
FROM public.households h
ON CONFLICT (household_id) DO NOTHING;


-- 4. Replace household creation while preserving its behavior.
-- The launch configuration row lock prevents a household
-- from being created halfway through launch activation.
CREATE OR REPLACE FUNCTION public.create_household(p_name text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  new_household_id uuid;
  current_user_id uuid;
  premium_launch_at timestamptz;
  trial_start timestamptz;
BEGIN
  current_user_id := (SELECT auth.uid());

  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'You must be signed in to create a household';
  END IF;

  IF p_name IS NULL
     OR length(trim(p_name)) < 1
     OR length(trim(p_name)) > 100 THEN
    RAISE EXCEPTION 'Household name must be between 1 and 100 characters';
  END IF;

  SELECT launch_at
  INTO premium_launch_at
  FROM public.premium_launch_config
  WHERE id = true
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Premium launch configuration is missing';
  END IF;

  INSERT INTO public.households (name, created_by)
  VALUES (trim(p_name), current_user_id)
  RETURNING id INTO new_household_id;

  INSERT INTO public.household_members
    (household_id, user_id, role, status)
  VALUES
    (new_household_id, current_user_id, 'owner', 'active');

  IF premium_launch_at IS NULL THEN
    INSERT INTO public.household_subscriptions (
      household_id, plan, status
    )
    VALUES (
      new_household_id, 'premium', 'pending_trial'
    );
  ELSE
    trial_start := transaction_timestamp();

    INSERT INTO public.household_subscriptions (
      household_id,
      plan,
      status,
      trial_started_at,
      trial_ends_at
    )
    VALUES (
      new_household_id,
      'premium',
      'trialing',
      trial_start,
      trial_start + interval '14 days'
    );
  END IF;

  RETURN new_household_id;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.create_household(text)
TO authenticated;


-- 5. Privileged, one-time launch activation.
-- Safe to call repeatedly: the first launch timestamp is retained.
-- Existing pending households receive the same 14-day window.
CREATE OR REPLACE FUNCTION public.activate_premium_launch()
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  actual_launch_at timestamptz;
BEGIN
  UPDATE public.premium_launch_config
  SET
    launch_at = COALESCE(launch_at, transaction_timestamp()),
    updated_at = transaction_timestamp()
  WHERE id = true
  RETURNING launch_at INTO actual_launch_at;

  IF actual_launch_at IS NULL THEN
    RAISE EXCEPTION 'Premium launch configuration is missing';
  END IF;

  UPDATE public.household_subscriptions
  SET
    status = 'trialing',
    trial_started_at = actual_launch_at,
    trial_ends_at = actual_launch_at + interval '14 days',
    updated_at = transaction_timestamp()
  WHERE status = 'pending_trial';

  RETURN actual_launch_at;
END;
$function$;

REVOKE ALL ON FUNCTION public.activate_premium_launch()
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.activate_premium_launch()
TO service_role;


-- 6. Secure Premium entitlement check.
-- Only active household members can receive a positive result.
CREATE OR REPLACE FUNCTION public.has_household_premium(
  target_household uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT
    CASE
      WHEN (SELECT auth.uid()) IS NULL THEN false
      WHEN NOT public.is_household_member(target_household) THEN false
      ELSE EXISTS (
        SELECT 1
        FROM public.household_subscriptions s
        WHERE s.household_id = target_household
          AND s.plan = 'premium'
          AND (
            s.status = 'active'
            OR (
              s.status = 'trialing'
              AND s.trial_ends_at > now()
            )
          )
      )
    END;
$function$;

REVOKE ALL ON FUNCTION public.has_household_premium(uuid)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.has_household_premium(uuid)
TO authenticated;


-- ============================================================
-- END COHOME PREMIUM FOUNDATION
-- ============================================================
