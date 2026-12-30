-- =============================================================================
-- Cadence 90-Day English Studio — Supabase RBAC, Realtime & InstaPay Schema
-- Run this script in the Supabase SQL Editor (idempotent where possible).
-- =============================================================================

-- 0. Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. PROFILES TABLE (single source of truth for RBAC & 90-day access)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  access_status TEXT NOT NULL DEFAULT 'pending' CHECK (access_status IN ('pending', 'active', 'expired', 'rejected')),
  access_expires_at TIMESTAMPTZ,
  cefr_level TEXT NOT NULL DEFAULT 'A2' CHECK (cefr_level IN ('A1', 'A2', 'B1', 'B2', 'C1')),
  current_day INTEGER NOT NULL DEFAULT 1 CHECK (current_day BETWEEN 1 AND 90),
  unlocked_up_to_day INTEGER NOT NULL DEFAULT 1 CHECK (unlocked_up_to_day BETWEEN 1 AND 90),
  xp INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0),
  streak INTEGER NOT NULL DEFAULT 0 CHECK (streak >= 0),
  last_check_in_date DATE,
  daily_goal_minutes INTEGER NOT NULL DEFAULT 20 CHECK (daily_goal_minutes IN (10, 20, 30)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Ensure columns exist if upgrading an existing profiles table
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  ADD COLUMN IF NOT EXISTS access_status TEXT NOT NULL DEFAULT 'pending' CHECK (access_status IN ('pending', 'active', 'expired', 'rejected')),
  ADD COLUMN IF NOT EXISTS access_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_profiles_access_expiry
  ON public.profiles (access_status, access_expires_at);

-- 2. PAYMENT REQUESTS TABLE (350 EGP InstaPay receipt verification)
CREATE TABLE IF NOT EXISTS public.payment_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  reference_code TEXT,
  amount_egp INTEGER NOT NULL DEFAULT 350 CHECK (amount_egp = 350),
  receipt_path TEXT,
  receipt_file_name TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by UUID REFERENCES public.profiles(id),
  reviewed_at TIMESTAMPTZ,
  admin_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_requests_user_id
  ON public.payment_requests (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_requests_status
  ON public.payment_requests (status, created_at DESC);

-- 3. UPDATED_AT TRIGGER HELPER
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_payment_requests_updated_at ON public.payment_requests;
CREATE TRIGGER trg_payment_requests_updated_at
  BEFORE UPDATE ON public.payment_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 4. AUTO-PROVISION PROFILE ON SIGNUP (always role='user', access_status='pending')
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role, access_status)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(NEW.email, '@', 1)),
    'user',
    'pending'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 5. SECURITY HELPERS (non-recursive admin & active-access checks)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.has_active_access(target_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = target_user_id
      AND (
        role = 'admin'
        OR (
          access_status = 'active'
          AND access_expires_at IS NOT NULL
          AND access_expires_at > NOW()
        )
      )
  );
$$;

-- 6. STRICT TRIGGER GUARDS (block client tampering with role / access / payment status)
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  -- Allow privileged server / SECURITY DEFINER / service_role / cron calls
  IF current_setting('app.allow_access_mutation', true) = 'true'
     OR current_setting('role', true) IN ('service_role', 'postgres')
     OR auth.role() = 'service_role'
     OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role
     OR NEW.access_status IS DISTINCT FROM OLD.access_status
     OR NEW.access_expires_at IS DISTINCT FROM OLD.access_expires_at THEN
    RAISE EXCEPTION 'Forbidden: role, access_status, and access_expires_at can only be updated by an administrator.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_profile_privilege_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_privilege_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

CREATE OR REPLACE FUNCTION public.enforce_pending_payment_request()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  -- Force user_id = auth.uid() and status = 'pending' for non-admin inserts
  IF NOT public.is_admin() AND auth.role() <> 'service_role' THEN
    NEW.user_id := auth.uid();
    NEW.status := 'pending';
    NEW.amount_egp := 350;
    NEW.reviewed_by := NULL;
    NEW.reviewed_at := NULL;
    NEW.admin_note := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_pending_payment_request ON public.payment_requests;
CREATE TRIGGER trg_enforce_pending_payment_request
  BEFORE INSERT ON public.payment_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_pending_payment_request();

-- 7. ROW-LEVEL SECURITY (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_requests ENABLE ROW LEVEL SECURITY;

-- Profiles RLS
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_own_or_admin"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "profiles_update_own_safe_fields" ON public.profiles;
CREATE POLICY "profiles_update_own_safe_fields"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (
    public.is_admin()
    OR (
      auth.uid() = id
      AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
      AND access_status = (SELECT p.access_status FROM public.profiles p WHERE p.id = auth.uid())
      AND access_expires_at IS NOT DISTINCT FROM (SELECT p.access_expires_at FROM public.profiles p WHERE p.id = auth.uid())
    )
  );

-- Payment Requests RLS
DROP POLICY IF EXISTS "payment_requests_select_own_or_admin" ON public.payment_requests;
CREATE POLICY "payment_requests_select_own_or_admin"
  ON public.payment_requests
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "payment_requests_insert_own_pending" ON public.payment_requests;
CREATE POLICY "payment_requests_insert_own_pending"
  ON public.payment_requests
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND status = 'pending'
    AND amount_egp = 350
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
  );

DROP POLICY IF EXISTS "payment_requests_update_admin_only" ON public.payment_requests;
CREATE POLICY "payment_requests_update_admin_only"
  ON public.payment_requests
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 8. ATOMIC SECURITY DEFINER RPC: APPROVE INSTAPAY PAYMENT (+90 DAYS)
CREATE OR REPLACE FUNCTION public.approve_instapay_payment(request_id UUID)
RETURNS public.payment_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request public.payment_requests;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin privileges required to approve payments.'
      USING ERRCODE = '42501';
  END IF;

  SELECT *
    INTO v_request
    FROM public.payment_requests
    WHERE id = request_id
    FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment request % not found.', request_id
      USING ERRCODE = 'P0002';
  END IF;

  IF v_request.status <> 'pending' THEN
    RAISE EXCEPTION 'Payment request % is already %.', request_id, v_request.status
      USING ERRCODE = '22023';
  END IF;

  -- Mark request approved
  UPDATE public.payment_requests
     SET status = 'approved',
         reviewed_by = auth.uid(),
         reviewed_at = NOW(),
         updated_at = NOW()
   WHERE id = request_id
   RETURNING * INTO v_request;

  -- Atomically grant 90-day active access
  PERFORM set_config('app.allow_access_mutation', 'true', true);

  UPDATE public.profiles
     SET access_status = 'active',
         access_expires_at = NOW() + INTERVAL '90 days',
         updated_at = NOW()
   WHERE id = v_request.user_id;

  RETURN v_request;
END;
$$;

REVOKE ALL ON FUNCTION public.approve_instapay_payment(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.approve_instapay_payment(UUID) TO authenticated;

-- 9. ATOMIC SECURITY DEFINER RPC: REJECT INSTAPAY PAYMENT
CREATE OR REPLACE FUNCTION public.reject_instapay_payment(request_id UUID, reason TEXT DEFAULT NULL)
RETURNS public.payment_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request public.payment_requests;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin privileges required to reject payments.'
      USING ERRCODE = '42501';
  END IF;

  SELECT *
    INTO v_request
    FROM public.payment_requests
    WHERE id = request_id
    FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment request % not found.', request_id
      USING ERRCODE = 'P0002';
  END IF;

  IF v_request.status <> 'pending' THEN
    RAISE EXCEPTION 'Payment request % is already %.', request_id, v_request.status
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.payment_requests
     SET status = 'rejected',
         reviewed_by = auth.uid(),
         reviewed_at = NOW(),
         admin_note = NULLIF(BTRIM(COALESCE(reason, '')), ''),
         updated_at = NOW()
   WHERE id = request_id
   RETURNING * INTO v_request;

  -- Only mark profile rejected if the user does not already have non-expired active access
  PERFORM set_config('app.allow_access_mutation', 'true', true);

  UPDATE public.profiles
     SET access_status = 'rejected',
         updated_at = NOW()
   WHERE id = v_request.user_id
     AND NOT (
       access_status = 'active'
       AND access_expires_at IS NOT NULL
       AND access_expires_at > NOW()
     );

  RETURN v_request;
END;
$$;

REVOKE ALL ON FUNCTION public.reject_instapay_payment(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reject_instapay_payment(UUID, TEXT) TO authenticated;

-- 10. PRIVATE STORAGE BUCKET FOR INSTAPAY RECEIPTS
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'receipts',
  'receipts',
  FALSE,
  10485760,
  ARRAY['image/png', 'image/jpeg', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "receipts_upload_own_folder" ON storage.objects;
CREATE POLICY "receipts_upload_own_folder"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'receipts'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "receipts_select_own_or_admin" ON storage.objects;
CREATE POLICY "receipts_select_own_or_admin"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'receipts'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );

-- 11. SUPABASE REALTIME PUBLICATION (instant UI unlock & admin queue sync)
ALTER TABLE public.profiles REPLICA IDENTITY FULL;
ALTER TABLE public.payment_requests REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'profiles'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'payment_requests'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.payment_requests;
  END IF;
END;
$$;

-- 12. HOURLY PG_CRON EXPIRATION JOB (two-layer 90-day revocation)
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_cron;
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'pg_cron extension could not be enabled automatically (%). Enable it in Dashboard > Database > Extensions if desired.', SQLERRM;
END;
$$;

CREATE OR REPLACE FUNCTION public.expire_overdue_profiles()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
BEGIN
  PERFORM set_config('app.allow_access_mutation', 'true', true);

  UPDATE public.profiles
     SET access_status = 'expired',
         updated_at = NOW()
   WHERE access_status = 'active'
     AND access_expires_at IS NOT NULL
     AND access_expires_at <= NOW();

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'expire-cadence-access-hourly') THEN
      PERFORM cron.unschedule('expire-cadence-access-hourly');
    END IF;
    PERFORM cron.schedule(
      'expire-cadence-access-hourly',
      '0 * * * *',
      'SELECT public.expire_overdue_profiles();'
    );
  END IF;
END;
$$;

-- 13. USER ROADMAPS TABLE (per-user personalized 90-day plans, preserved across pass expiry)
CREATE TABLE IF NOT EXISTS public.user_roadmaps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  cefr_level TEXT NOT NULL CHECK (cefr_level IN ('A1', 'A2', 'B1', 'B2', 'C1')),
  roadmap_json JSONB NOT NULL,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_roadmaps_user_id
  ON public.user_roadmaps (user_id);

DROP TRIGGER IF EXISTS trg_user_roadmaps_updated_at ON public.user_roadmaps;
CREATE TRIGGER trg_user_roadmaps_updated_at
  BEFORE UPDATE ON public.user_roadmaps
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.user_roadmaps ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_roadmaps_select_own_or_admin" ON public.user_roadmaps;
CREATE POLICY "user_roadmaps_select_own_or_admin"
  ON public.user_roadmaps
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "user_roadmaps_insert_own" ON public.user_roadmaps;
CREATE POLICY "user_roadmaps_insert_own"
  ON public.user_roadmaps
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_roadmaps_update_own_or_admin" ON public.user_roadmaps;
CREATE POLICY "user_roadmaps_update_own_or_admin"
  ON public.user_roadmaps
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id OR public.is_admin())
  WITH CHECK (auth.uid() = user_id OR public.is_admin());

ALTER TABLE public.user_roadmaps REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'user_roadmaps'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.user_roadmaps;
  END IF;
END;
$$;

-- 14. EXAMPLE: Promote your first admin account manually in the SQL Editor:
-- UPDATE public.profiles
-- SET role = 'admin', access_status = 'active', access_expires_at = NOW() + INTERVAL '365 days'
-- WHERE email = 'your-admin-email@example.com';
