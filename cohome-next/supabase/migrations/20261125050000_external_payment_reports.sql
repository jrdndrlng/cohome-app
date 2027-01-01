-- Cohome: external payment reporting and receiver confirmation.
-- Existing manual payment records are intentionally left unchanged.

CREATE TABLE IF NOT EXISTS public.household_external_payment_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL,
  share_id uuid NOT NULL REFERENCES public.household_charge_shares(id) ON DELETE CASCADE,
  sender_user_id uuid NOT NULL REFERENCES auth.users(id),
  receiver_user_id uuid NOT NULL REFERENCES auth.users(id),
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  method text NOT NULL CHECK (
    method IN (
      'Cash App',
      'Apple Cash',
      'PayPal',
      'Venmo',
      'Google Pay',
      'Other'
    )
  ),
  reference text,
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'confirmed', 'not_received', 'cancelled')
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz,
  confirmed_at timestamptz
);

CREATE INDEX IF NOT EXISTS external_payment_reports_share_idx
  ON public.household_external_payment_reports (share_id, status);

CREATE INDEX IF NOT EXISTS external_payment_reports_receiver_idx
  ON public.household_external_payment_reports (receiver_user_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS external_payment_reports_sender_idx
  ON public.household_external_payment_reports (sender_user_id, created_at DESC);

ALTER TABLE public.household_external_payment_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their external payment reports"
  ON public.household_external_payment_reports;

CREATE POLICY "Users can view their external payment reports"
  ON public.household_external_payment_reports
  FOR SELECT TO authenticated
  USING (
    auth.uid() = sender_user_id
    OR auth.uid() = receiver_user_id
  );

REVOKE ALL ON public.household_external_payment_reports FROM anon, authenticated;
GRANT SELECT ON public.household_external_payment_reports TO authenticated;

-- A sender can report only their own assigned share. The charge creator
-- receives the confirmation request. Pending reports reserve part of the
-- balance so multiple reports cannot exceed the amount owed.

CREATE OR REPLACE FUNCTION public.create_household_external_payment_report(
  p_household_id uuid,
  p_share_id uuid,
  p_amount numeric,
  p_method text,
  p_reference text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_sender uuid := auth.uid();
  v_receiver uuid;
  v_resident_id uuid;
  v_amount_owed numeric(12,2);
  v_already_accounted numeric(12,2);
  v_report_id uuid;
  v_sender_name text;
  v_bill_title text;
BEGIN
  IF v_sender IS NULL THEN
    RAISE EXCEPTION 'You must be signed in to report a payment.';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 OR round(p_amount, 2) <> p_amount THEN
    RAISE EXCEPTION 'Enter a valid payment amount with up to two decimal places.';
  END IF;

  IF p_method NOT IN ('Cash App', 'Apple Cash', 'PayPal', 'Venmo', 'Google Pay', 'Other') THEN
    RAISE EXCEPTION 'Choose a supported payment method.';
  END IF;

  IF length(coalesce(p_reference, '')) > 180 THEN
    RAISE EXCEPTION 'The payment reference must be 180 characters or fewer.';
  END IF;

  SELECT s.resident_id, s.amount_owed, c.created_by, c.title
    INTO v_resident_id, v_amount_owed, v_receiver, v_bill_title
  FROM public.household_charge_shares s
  JOIN public.household_charges c ON c.id = s.charge_id
  WHERE s.id = p_share_id
    AND s.household_id = p_household_id
    AND c.household_id = p_household_id
  FOR UPDATE OF s;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'That bill share could not be found.';
  END IF;

  IF v_receiver IS NULL OR v_receiver = v_sender THEN
    RAISE EXCEPTION 'This bill does not have a different, identifiable recipient.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.household_residents r
    WHERE r.id = v_resident_id
      AND r.household_id = p_household_id
      AND r.user_id = v_sender
      AND r.status = 'active'
  ) THEN
    RAISE EXCEPTION 'Your account must be linked to the resident assigned this bill share.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.household_members m
    WHERE m.household_id = p_household_id
      AND m.user_id = v_receiver
  ) THEN
    RAISE EXCEPTION 'The bill creator is no longer an active household member.';
  END IF;

  SELECT
    coalesce((
      SELECT sum(p.amount_paid)
      FROM public.household_charge_payments p
      WHERE p.share_id = p_share_id
        AND p.household_id = p_household_id
    ), 0)
    +
    coalesce((
      SELECT sum(r.amount)
      FROM public.household_external_payment_reports r
      WHERE r.share_id = p_share_id
        AND r.status = 'pending'
    ), 0)
  INTO v_already_accounted;

  IF p_amount > v_amount_owed - v_already_accounted THEN
    RAISE EXCEPTION 'That amount exceeds the remaining unreported balance.';
  END IF;

  SELECT r.full_name
    INTO v_sender_name
  FROM public.household_residents r
  WHERE r.id = v_resident_id;

  INSERT INTO public.household_external_payment_reports (
    household_id,
    share_id,
    sender_user_id,
    receiver_user_id,
    amount,
    method,
    reference
  )
  VALUES (
    p_household_id,
    p_share_id,
    v_sender,
    v_receiver,
    p_amount,
    p_method,
    nullif(trim(p_reference), '')
  )
  RETURNING id INTO v_report_id;

  INSERT INTO public.household_notifications (
    household_id,
    user_id,
    category,
    title,
    body,
    source_type,
    source_id,
    event_key
  )
  VALUES (
    p_household_id,
    v_receiver,
    'bills',
    'Payment reported',
    coalesce(v_sender_name, 'A household member')
      || ' reported $' || to_char(p_amount, 'FM999999990.00')
      || ' via ' || p_method || ' for ' || coalesce(v_bill_title, 'a bill')
      || '. Please confirm whether you received it.',
    'external_payment_report',
    v_report_id,
    'external-payment:' || v_report_id::text || ':pending'
  )
  ON CONFLICT (user_id, event_key) DO NOTHING;

  RETURN v_report_id;
END;
$$;

-- Only the intended recipient can confirm or reject a pending report.

CREATE OR REPLACE FUNCTION public.respond_to_household_external_payment_report(
  p_report_id uuid,
  p_confirm boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_report public.household_external_payment_reports%ROWTYPE;
  v_title text;
  v_body text;
  v_event text;
BEGIN
  SELECT *
    INTO v_report
  FROM public.household_external_payment_reports
  WHERE id = p_report_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment report not found.';
  END IF;

  IF auth.uid() IS NULL OR auth.uid() <> v_report.receiver_user_id THEN
    RAISE EXCEPTION 'Only the payment recipient can respond to this report.';
  END IF;

  IF v_report.status <> 'pending' THEN
    RAISE EXCEPTION 'This payment report has already been handled.';
  END IF;

  UPDATE public.household_external_payment_reports
  SET
    status = CASE WHEN p_confirm THEN 'confirmed' ELSE 'not_received' END,
    updated_at = now(),
    responded_at = now(),
    confirmed_at = CASE WHEN p_confirm THEN now() ELSE NULL END
  WHERE id = p_report_id;

  -- Confirmed external payments enter the existing ledger exactly once.
  IF p_confirm THEN
    INSERT INTO public.household_charge_payments (
      household_id,
      share_id,
      amount_paid,
      note,
      recorded_by
    )
    VALUES (
      v_report.household_id,
      v_report.share_id,
      v_report.amount,
      'External payment confirmed: ' || v_report.method,
      auth.uid()
    );
  END IF;

  v_title := CASE
    WHEN p_confirm THEN 'Payment confirmed'
    ELSE 'Payment not confirmed'
  END;

  v_body := CASE
    WHEN p_confirm THEN
      'Your household payment report for $'
        || to_char(v_report.amount, 'FM999999990.00')
        || ' via ' || v_report.method || ' was confirmed.'
    ELSE
      'The recipient has not confirmed your reported payment of $'
        || to_char(v_report.amount, 'FM999999990.00')
        || ' via ' || v_report.method
        || '. Please follow up with them directly.'
  END;

  v_event := 'external-payment:' || p_report_id::text
    || CASE WHEN p_confirm THEN ':confirmed' ELSE ':not-received' END;

  INSERT INTO public.household_notifications (
    household_id,
    user_id,
    category,
    title,
    body,
    source_type,
    source_id,
    event_key
  )
  VALUES (
    v_report.household_id,
    v_report.sender_user_id,
    'bills',
    v_title,
    v_body,
    'external_payment_report',
    p_report_id,
    v_event
  )
  ON CONFLICT (user_id, event_key) DO NOTHING;
END;
$$;

-- The sender may cancel only while the report is still pending.

CREATE OR REPLACE FUNCTION public.cancel_household_external_payment_report(
  p_report_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_report public.household_external_payment_reports%ROWTYPE;
BEGIN
  SELECT *
    INTO v_report
  FROM public.household_external_payment_reports
  WHERE id = p_report_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment report not found.';
  END IF;

  IF auth.uid() IS NULL OR auth.uid() <> v_report.sender_user_id THEN
    RAISE EXCEPTION 'Only the sender can cancel this payment report.';
  END IF;

  IF v_report.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending payment reports can be cancelled.';
  END IF;

  UPDATE public.household_external_payment_reports
  SET status = 'cancelled', updated_at = now(), responded_at = now()
  WHERE id = p_report_id;

  INSERT INTO public.household_notifications (
    household_id,
    user_id,
    category,
    title,
    body,
    source_type,
    source_id,
    event_key
  )
  VALUES (
    v_report.household_id,
    v_report.receiver_user_id,
    'bills',
    'Payment report cancelled',
    'A household member cancelled a pending external payment report for $'
      || to_char(v_report.amount, 'FM999999990.00') || '.',
    'external_payment_report',
    p_report_id,
    'external-payment:' || p_report_id::text || ':cancelled'
  )
  ON CONFLICT (user_id, event_key) DO NOTHING;
END;
$$;

REVOKE ALL ON FUNCTION public.create_household_external_payment_report(uuid, uuid, numeric, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.respond_to_household_external_payment_report(uuid, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cancel_household_external_payment_report(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_household_external_payment_report(uuid, uuid, numeric, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_to_household_external_payment_report(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_household_external_payment_report(uuid) TO authenticated;
