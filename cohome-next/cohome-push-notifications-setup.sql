-- Cohome native push notifications
-- Run AFTER deploying supabase/functions/send-household-push.
-- Before running the final section, replace the two Vault placeholders
-- with your own Supabase project URL and service_role key.
-- Never put these secrets in app.json or client-side code.

CREATE TABLE IF NOT EXISTS public.household_push_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  expo_push_token text NOT NULL,
  platform text NOT NULL CHECK (platform IN ('ios', 'android')),
  device_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, expo_push_token)
);

CREATE INDEX IF NOT EXISTS household_push_tokens_user_idx
ON public.household_push_tokens (user_id);

ALTER TABLE public.household_push_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own push tokens"
ON public.household_push_tokens;
CREATE POLICY "Users read own push tokens"
ON public.household_push_tokens FOR SELECT TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Active members register own push tokens"
ON public.household_push_tokens;
CREATE POLICY "Active members register own push tokens"
ON public.household_push_tokens FOR INSERT TO authenticated
WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.household_members hm
    WHERE hm.user_id = auth.uid()
      AND hm.status = 'active'
  )
);

DROP POLICY IF EXISTS "Users update own push tokens"
ON public.household_push_tokens;
CREATE POLICY "Users update own push tokens"
ON public.household_push_tokens FOR UPDATE TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

CREATE TABLE IF NOT EXISTS public.household_push_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id uuid NOT NULL UNIQUE
    REFERENCES public.household_notifications(id) ON DELETE CASCADE,
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'sent', 'skipped', 'failed')),
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  locked_at timestamptz,
  processed_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS household_push_queue_pending_idx
ON public.household_push_queue (status, next_attempt_at, created_at);

ALTER TABLE public.household_push_queue ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.enqueue_household_push()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.household_push_queue (
    notification_id, household_id, user_id
  )
  VALUES (NEW.id, NEW.household_id, NEW.user_id)
  ON CONFLICT (notification_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS household_notification_enqueue_push
ON public.household_notifications;

CREATE TRIGGER household_notification_enqueue_push
AFTER INSERT ON public.household_notifications
FOR EACH ROW
EXECUTE FUNCTION public.enqueue_household_push();

CREATE OR REPLACE FUNCTION public.claim_household_push_jobs(p_limit integer DEFAULT 50)
RETURNS TABLE (
  id uuid,
  notification_id uuid,
  household_id uuid,
  user_id uuid,
  attempts integer
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  WITH picked AS (
    SELECT q.id
    FROM public.household_push_queue q
    WHERE (
      (q.status = 'pending' AND q.next_attempt_at <= now())
      OR
      (q.status = 'processing' AND q.locked_at < now() - interval '5 minutes')
    )
      AND q.attempts < 5
    ORDER BY q.created_at
    FOR UPDATE SKIP LOCKED
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 100)
  )
  UPDATE public.household_push_queue q
  SET
    status = 'processing',
    attempts = q.attempts + 1,
    locked_at = now()
  FROM picked
  WHERE q.id = picked.id
  RETURNING q.id, q.notification_id, q.household_id, q.user_id, q.attempts;
$$;

REVOKE ALL ON FUNCTION public.claim_household_push_jobs(integer)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.claim_household_push_jobs(integer)
TO service_role;

-- Enable Supabase scheduling and secure Vault storage.
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;
CREATE EXTENSION IF NOT EXISTS supabase_vault WITH SCHEMA vault;

-- Add these secrets once. Replace the example values first.
SELECT vault.create_secret(
  'https://YOUR_PROJECT_REF.supabase.co',
  'cohome_project_url',
  'Cohome Supabase project URL for push worker'
)
WHERE NOT EXISTS (
  SELECT 1 FROM vault.secrets WHERE name = 'cohome_project_url'
);

SELECT vault.create_secret(
  'YOUR_SUPABASE_SERVICE_ROLE_KEY',
  'cohome_service_role_key',
  'Cohome push worker service role key'
)
WHERE NOT EXISTS (
  SELECT 1 FROM vault.secrets WHERE name = 'cohome_service_role_key'
);

DO $$
DECLARE existing_job bigint;
BEGIN
  SELECT jobid INTO existing_job
  FROM cron.job
  WHERE jobname = 'cohome-push-worker';

  IF existing_job IS NOT NULL THEN
    PERFORM cron.unschedule(existing_job);
  END IF;
END;
$$;

SELECT cron.schedule(
  'cohome-push-worker',
  '* * * * *',
  $job$
    SELECT net.http_post(
      url := (
        SELECT decrypted_secret
        FROM vault.decrypted_secrets
        WHERE name = 'cohome_project_url'
      ) || '/functions/v1/send-household-push',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', (
          SELECT decrypted_secret
          FROM vault.decrypted_secrets
          WHERE name = 'cohome_service_role_key'
        ),
        'Authorization', 'Bearer ' || (
          SELECT decrypted_secret
          FROM vault.decrypted_secrets
          WHERE name = 'cohome_service_role_key'
        )
      ),
      body := '{}'::jsonb
    );
  $job$
);
