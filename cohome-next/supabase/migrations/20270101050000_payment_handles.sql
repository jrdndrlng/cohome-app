-- Payment handles for bill pay links. Run in Supabase SQL editor.
-- household_profiles holds per-household member display data read by the app.
ALTER TABLE public.household_profiles ADD COLUMN IF NOT EXISTS cashapp_handle text;
ALTER TABLE public.household_profiles ADD COLUMN IF NOT EXISTS venmo_handle text;
ALTER TABLE public.household_profiles ADD COLUMN IF NOT EXISTS googlepay_handle text;
-- RLS: existing household_profiles policies should already allow members to
-- read housemates' profiles and update their own row. Verify policies cover
-- these columns (column-level grants are not used by default in Postgres RLS).
