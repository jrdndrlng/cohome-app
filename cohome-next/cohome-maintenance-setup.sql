-- Cohome Maintenance Center
-- Incremental setup: adds maintenance tables and a private repair-photo bucket.

CREATE TABLE IF NOT EXISTS public.household_maintenance_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 180),
  description text,
  priority text NOT NULL DEFAULT 'normal'
    CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  status text NOT NULL DEFAULT 'reported'
    CHECK (status IN ('reported', 'in_progress', 'waiting', 'completed')),
  assigned_to uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  photo_path text,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS household_maintenance_requests_household_created_idx
ON public.household_maintenance_requests (household_id, created_at DESC);

CREATE INDEX IF NOT EXISTS household_maintenance_requests_assigned_idx
ON public.household_maintenance_requests (assigned_to, status);

CREATE TABLE IF NOT EXISTS public.household_maintenance_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL
    REFERENCES public.household_maintenance_requests(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS household_maintenance_comments_request_created_idx
ON public.household_maintenance_comments (request_id, created_at ASC);

CREATE TABLE IF NOT EXISTS public.household_maintenance_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 180),
  description text,
  due_date date,
  recurrence text NOT NULL DEFAULT 'none'
    CHECK (recurrence IN ('none', 'weekly', 'monthly', 'quarterly', 'yearly')),
  assigned_to uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  is_completed boolean NOT NULL DEFAULT false,
  last_completed_at timestamptz,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS household_maintenance_tasks_household_due_idx
ON public.household_maintenance_tasks (household_id, due_date ASC);

ALTER TABLE public.household_maintenance_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.household_maintenance_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.household_maintenance_tasks ENABLE ROW LEVEL SECURITY;

-- Requests: active household members can view and create.
DROP POLICY IF EXISTS "Maintenance members read requests"
ON public.household_maintenance_requests;
CREATE POLICY "Maintenance members read requests"
ON public.household_maintenance_requests FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.household_members hm
    WHERE hm.household_id = household_maintenance_requests.household_id
      AND hm.user_id = auth.uid() AND hm.status = 'active'
  )
);

DROP POLICY IF EXISTS "Maintenance members create requests"
ON public.household_maintenance_requests;
CREATE POLICY "Maintenance members create requests"
ON public.household_maintenance_requests FOR INSERT TO authenticated
WITH CHECK (
  created_by = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.household_members hm
    WHERE hm.household_id = household_maintenance_requests.household_id
      AND hm.user_id = auth.uid() AND hm.status = 'active'
  )
);

-- Any active household member can update a request's status or assignment.
DROP POLICY IF EXISTS "Maintenance members update requests"
ON public.household_maintenance_requests;
CREATE POLICY "Maintenance members update requests"
ON public.household_maintenance_requests FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.household_members hm
    WHERE hm.household_id = household_maintenance_requests.household_id
      AND hm.user_id = auth.uid() AND hm.status = 'active'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.household_members hm
    WHERE hm.household_id = household_maintenance_requests.household_id
      AND hm.user_id = auth.uid() AND hm.status = 'active'
  )
);

DROP POLICY IF EXISTS "Maintenance authors and admins delete requests"
ON public.household_maintenance_requests;
CREATE POLICY "Maintenance authors and admins delete requests"
ON public.household_maintenance_requests FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.household_members hm
    WHERE hm.household_id = household_maintenance_requests.household_id
      AND hm.user_id = auth.uid() AND hm.status = 'active'
      AND (
        household_maintenance_requests.created_by = auth.uid()
        OR hm.role IN ('owner', 'admin')
      )
  )
);

-- Comments: active household members can read and add.
DROP POLICY IF EXISTS "Maintenance members read comments"
ON public.household_maintenance_comments;
CREATE POLICY "Maintenance members read comments"
ON public.household_maintenance_comments FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.household_maintenance_requests r
    JOIN public.household_members hm ON hm.household_id = r.household_id
    WHERE r.id = household_maintenance_comments.request_id
      AND hm.user_id = auth.uid() AND hm.status = 'active'
  )
);

DROP POLICY IF EXISTS "Maintenance members add comments"
ON public.household_maintenance_comments;
CREATE POLICY "Maintenance members add comments"
ON public.household_maintenance_comments FOR INSERT TO authenticated
WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1
    FROM public.household_maintenance_requests r
    JOIN public.household_members hm ON hm.household_id = r.household_id
    WHERE r.id = household_maintenance_comments.request_id
      AND hm.user_id = auth.uid() AND hm.status = 'active'
  )
);

DROP POLICY IF EXISTS "Maintenance authors and admins delete comments"
ON public.household_maintenance_comments;
CREATE POLICY "Maintenance authors and admins delete comments"
ON public.household_maintenance_comments FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.household_maintenance_requests r
    JOIN public.household_members hm ON hm.household_id = r.household_id
    WHERE r.id = household_maintenance_comments.request_id
      AND hm.user_id = auth.uid() AND hm.status = 'active'
      AND (
        household_maintenance_comments.user_id = auth.uid()
        OR hm.role IN ('owner', 'admin')
      )
  )
);

-- Checklist: active members can view, add, update, and remove household tasks.
DROP POLICY IF EXISTS "Maintenance members read tasks"
ON public.household_maintenance_tasks;
CREATE POLICY "Maintenance members read tasks"
ON public.household_maintenance_tasks FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.household_members hm
    WHERE hm.household_id = household_maintenance_tasks.household_id
      AND hm.user_id = auth.uid() AND hm.status = 'active'
  )
);

DROP POLICY IF EXISTS "Maintenance members add tasks"
ON public.household_maintenance_tasks;
CREATE POLICY "Maintenance members add tasks"
ON public.household_maintenance_tasks FOR INSERT TO authenticated
WITH CHECK (
  created_by = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.household_members hm
    WHERE hm.household_id = household_maintenance_tasks.household_id
      AND hm.user_id = auth.uid() AND hm.status = 'active'
  )
);

DROP POLICY IF EXISTS "Maintenance members update tasks"
ON public.household_maintenance_tasks;
CREATE POLICY "Maintenance members update tasks"
ON public.household_maintenance_tasks FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.household_members hm
    WHERE hm.household_id = household_maintenance_tasks.household_id
      AND hm.user_id = auth.uid() AND hm.status = 'active'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.household_members hm
    WHERE hm.household_id = household_maintenance_tasks.household_id
      AND hm.user_id = auth.uid() AND hm.status = 'active'
  )
);

DROP POLICY IF EXISTS "Maintenance members delete tasks"
ON public.household_maintenance_tasks;
CREATE POLICY "Maintenance members delete tasks"
ON public.household_maintenance_tasks FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.household_members hm
    WHERE hm.household_id = household_maintenance_tasks.household_id
      AND hm.user_id = auth.uid() AND hm.status = 'active'
  )
);

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.household_maintenance_requests,
   public.household_maintenance_comments,
   public.household_maintenance_tasks
TO authenticated;

-- Private storage bucket for repair photos.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'maintenance-photos',
  'maintenance-photos',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS "Household members read maintenance photos"
ON storage.objects;
CREATE POLICY "Household members read maintenance photos"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'maintenance-photos'
  AND EXISTS (
    SELECT 1 FROM public.household_members hm
    WHERE hm.household_id::text = (storage.foldername(name))[1]
      AND hm.user_id = auth.uid()
      AND hm.status = 'active'
  )
);

DROP POLICY IF EXISTS "Household members upload maintenance photos"
ON storage.objects;
CREATE POLICY "Household members upload maintenance photos"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'maintenance-photos'
  AND (storage.foldername(name))[2] = auth.uid()::text
  AND EXISTS (
    SELECT 1 FROM public.household_members hm
    WHERE hm.household_id::text = (storage.foldername(name))[1]
      AND hm.user_id = auth.uid()
      AND hm.status = 'active'
  )
);

DROP POLICY IF EXISTS "Household members update own maintenance photos"
ON storage.objects;
CREATE POLICY "Household members update own maintenance photos"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'maintenance-photos'
  AND (storage.foldername(name))[2] = auth.uid()::text
  AND EXISTS (
    SELECT 1 FROM public.household_members hm
    WHERE hm.household_id::text = (storage.foldername(name))[1]
      AND hm.user_id = auth.uid()
      AND hm.status = 'active'
  )
)
WITH CHECK (
  bucket_id = 'maintenance-photos'
  AND (storage.foldername(name))[2] = auth.uid()::text
  AND EXISTS (
    SELECT 1 FROM public.household_members hm
    WHERE hm.household_id::text = (storage.foldername(name))[1]
      AND hm.user_id = auth.uid()
      AND hm.status = 'active'
  )
);

DROP POLICY IF EXISTS "Household members delete maintenance photos"
ON storage.objects;
CREATE POLICY "Household members delete maintenance photos"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'maintenance-photos'
  AND EXISTS (
    SELECT 1 FROM public.household_members hm
    WHERE hm.household_id::text = (storage.foldername(name))[1]
      AND hm.user_id = auth.uid()
      AND hm.status = 'active'
      AND (
        (storage.foldername(name))[2] = auth.uid()::text
        OR hm.role IN ('owner', 'admin')
      )
  )
);
