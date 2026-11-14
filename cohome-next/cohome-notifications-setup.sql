-- Cohome Notifications Center
-- Run this complete script in the Supabase SQL Editor.

CREATE TABLE IF NOT EXISTS public.household_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (
    category IN ('chores', 'bills', 'maintenance', 'inventory', 'announcements')
  ),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 180),
  body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 2000),
  source_type text NOT NULL,
  source_id uuid NOT NULL,
  event_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz,
  UNIQUE (user_id, event_key)
);

CREATE INDEX IF NOT EXISTS household_notifications_user_created_idx
ON public.household_notifications (household_id, user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS household_notifications_unread_idx
ON public.household_notifications (user_id, read_at)
WHERE read_at IS NULL;

CREATE TABLE IF NOT EXISTS public.household_notification_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  chores boolean NOT NULL DEFAULT true,
  bills boolean NOT NULL DEFAULT true,
  maintenance boolean NOT NULL DEFAULT true,
  inventory boolean NOT NULL DEFAULT true,
  announcements boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (household_id, user_id)
);

ALTER TABLE public.household_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.household_notification_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members read own notifications"
ON public.household_notifications;
CREATE POLICY "Members read own notifications"
ON public.household_notifications FOR SELECT TO authenticated
USING (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.household_members hm
    WHERE hm.household_id = household_notifications.household_id
      AND hm.user_id = auth.uid()
      AND hm.status = 'active'
  )
);

DROP POLICY IF EXISTS "Members create own notifications"
ON public.household_notifications;
CREATE POLICY "Members create own notifications"
ON public.household_notifications FOR INSERT TO authenticated
WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.household_members hm
    WHERE hm.household_id = household_notifications.household_id
      AND hm.user_id = auth.uid()
      AND hm.status = 'active'
  )
);

DROP POLICY IF EXISTS "Members update own notifications"
ON public.household_notifications;
CREATE POLICY "Members update own notifications"
ON public.household_notifications FOR UPDATE TO authenticated
USING (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.household_members hm
    WHERE hm.household_id = household_notifications.household_id
      AND hm.user_id = auth.uid()
      AND hm.status = 'active'
  )
)
WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.household_members hm
    WHERE hm.household_id = household_notifications.household_id
      AND hm.user_id = auth.uid()
      AND hm.status = 'active'
  )
);

DROP POLICY IF EXISTS "Members read own notification preferences"
ON public.household_notification_preferences;
CREATE POLICY "Members read own notification preferences"
ON public.household_notification_preferences FOR SELECT TO authenticated
USING (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.household_members hm
    WHERE hm.household_id = household_notification_preferences.household_id
      AND hm.user_id = auth.uid()
      AND hm.status = 'active'
  )
);

DROP POLICY IF EXISTS "Members manage own notification preferences"
ON public.household_notification_preferences;
CREATE POLICY "Members manage own notification preferences"
ON public.household_notification_preferences FOR ALL TO authenticated
USING (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.household_members hm
    WHERE hm.household_id = household_notification_preferences.household_id
      AND hm.user_id = auth.uid()
      AND hm.status = 'active'
  )
)
WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.household_members hm
    WHERE hm.household_id = household_notification_preferences.household_id
      AND hm.user_id = auth.uid()
      AND hm.status = 'active'
  )
);
