import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { RealtimeChannel, Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { CEFRLevel, PersonalizedRoadmap } from '../types/learning';
import {
  isProfileAccessActive,
  type PaymentRequestRow,
  type ProfileRow,
  type UserRoadmapRow,
} from '../types/supabase';

interface SubmitPaymentInput {
  fullName: string;
  phoneNumber: string;
  referenceCode?: string;
  receiptFile?: File | null;
}

interface UpdateProgressPatch {
  cefr_level?: ProfileRow['cefr_level'];
  current_day?: number;
  unlocked_up_to_day?: number;
  xp?: number;
  streak?: number;
  last_check_in_date?: string | null;
  daily_goal_minutes?: number;
}

type AdminAuthMode = 'env' | 'claimed' | 'unclaimed';

interface AuthContextValue {
  isConfigured: boolean;
  loading: boolean;
  session: Session | null;
  user: User | null;
  profile: ProfileRow | null;
  userRoadmap: UserRoadmapRow | null;
  myPaymentRequests: PaymentRequestRow[];
  adminPaymentRequests: PaymentRequestRow[];
  isAdmin: boolean;
  hasActiveAccess: boolean;
  adminPasscodeActive: boolean;
  adminAuthMode: AdminAuthMode;
  supabaseServiceConfigured: boolean;
  adminNotice: string | null;
  lastSyncedAt: string | null;
  authError: string | null;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: string | null; needsConfirmation?: boolean }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  loginWithAdminPassword: (password: string) => Promise<{ error: string | null; needsClaim?: boolean }>;
  claimFirstRunAdminPassword: (password: string) => Promise<{ error: string | null }>;
  logoutAdminPasscode: () => Promise<void>;
  submitInstaPayRequest: (input: SubmitPaymentInput) => Promise<{ error: string | null; request?: PaymentRequestRow }>;
  approvePayment: (requestId: string) => Promise<{ error: string | null }>;
  rejectPayment: (requestId: string, reason?: string) => Promise<{ error: string | null }>;
  getReceiptSignedUrl: (path: string) => Promise<string | null>;
  syncLearningProgress: (patch: UpdateProgressPatch) => Promise<void>;
  saveUserRoadmap: (cefrLevel: CEFRLevel, roadmap: PersonalizedRoadmap) => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function upsertPaymentRequest(
  list: PaymentRequestRow[],
  incoming: PaymentRequestRow
): PaymentRequestRow[] {
  const exists = list.some((item) => item.id === incoming.id);
  const next = exists
    ? list.map((item) => (item.id === incoming.id ? incoming : item))
    : [incoming, ...list];
  return next.sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [userRoadmap, setUserRoadmap] = useState<UserRoadmapRow | null>(null);
  const [myPaymentRequests, setMyPaymentRequests] = useState<PaymentRequestRow[]>([]);
  const [adminPaymentRequests, setAdminPaymentRequests] = useState<PaymentRequestRow[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [clockTick, setClockTick] = useState<number>(() => Date.now());
  // Held strictly in React memory — never persisted in localStorage or sessionStorage
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminAuthMode, setAdminAuthMode] = useState<AdminAuthMode>('unclaimed');
  const [supabaseServiceConfigured, setSupabaseServiceConfigured] = useState<boolean>(false);
  const [adminNotice, setAdminNotice] = useState<string | null>(null);

  const userChannelRef = useRef<RealtimeChannel | null>(null);
  const adminChannelRef = useRef<RealtimeChannel | null>(null);

  const user = session?.user ?? null;
  const adminPasscodeActive = Boolean(adminToken);
  const isAdmin = profile?.role === 'admin' || adminPasscodeActive;

  // Live expiry check tied to clockTick so expired access locks immediately even without reload
  const hasActiveAccess = useMemo(() => {
    void clockTick;
    return isProfileAccessActive(profile);
  }, [profile, clockTick]);

  // Fetch server-side admin passcode configuration state (no secrets exposed)
  useEffect(() => {
    let active = true;
    const checkStatus = async () => {
      try {
        const headers: Record<string, string> = {};
        if (adminToken) headers.Authorization = `Bearer ${adminToken}`;
        const res = await fetch('/api/admin/auth/status', { headers });
        if (!res.ok || !active) return;
        const data = (await res.json()) as {
          mode?: AdminAuthMode;
          authenticated?: boolean;
          supabaseServiceConfigured?: boolean;
        };
        if (data.mode) setAdminAuthMode(data.mode);
        setSupabaseServiceConfigured(Boolean(data.supabaseServiceConfigured));
        if (adminToken && data.authenticated === false) {
          setAdminToken(null);
        }
      } catch {
        // Ignore transient offline status checks
      }
    };
    void checkStatus();
    return () => {
      active = false;
    };
  }, [adminToken]);

  const cleanupChannels = useCallback(() => {
    if (!supabase) return;
    if (userChannelRef.current) {
      void supabase.removeChannel(userChannelRef.current);
      userChannelRef.current = null;
    }
    if (adminChannelRef.current) {
      void supabase.removeChannel(adminChannelRef.current);
      adminChannelRef.current = null;
    }
  }, []);

  const fetchAdminQueueFromServer = useCallback(async (token: string) => {
    const res = await fetch('/api/admin/payment-requests', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = (await res.json().catch(() => null)) as
      | { items?: PaymentRequestRow[]; notice?: string; supabaseServiceConfigured?: boolean }
      | null;
    if (res.status === 401) {
      setAdminToken(null);
      return;
    }
    if (data) {
      setSupabaseServiceConfigured(Boolean(data.supabaseServiceConfigured));
      setAdminNotice(data.notice ?? null);
      if (Array.isArray(data.items)) {
        setAdminPaymentRequests(data.items);
      }
    }
  }, []);

  const fetchAdminQueue = useCallback(async () => {
    if (profile?.role === 'admin' && supabase) {
      setAdminNotice(null);
      const { data, error } = await supabase
        .from('payment_requests')
        .select('*')
        .order('created_at', { ascending: false });
      if (!error && Array.isArray(data)) {
        setAdminPaymentRequests(data as PaymentRequestRow[]);
      }
      return;
    }
    if (adminToken) {
      await fetchAdminQueueFromServer(adminToken);
    }
  }, [adminToken, fetchAdminQueueFromServer, profile?.role]);

  /**
   * Re-fetches the live profiles row and payment_requests directly from Supabase
   * with no localStorage/sessionStorage caching for role, access_status, or expiry.
   */
  const fetchLiveAccountState = useCallback(
    async (userId: string) => {
      if (!supabase) return;
      setAuthError(null);

      const [profileRes, paymentsRes, roadmapRes] = await Promise.all([
        supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle(),
        supabase
          .from('payment_requests')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: false }),
        supabase
          .from('user_roadmaps')
          .select('*')
          .eq('user_id', userId)
          .maybeSingle(),
      ]);

      if (profileRes.error) {
        setAuthError(profileRes.error.message);
      } else {
        const liveProfile = (profileRes.data as ProfileRow | null) ?? null;
        setProfile(liveProfile);
        if (liveProfile?.role === 'admin') {
          await fetchAdminQueue();
        } else {
          setAdminPaymentRequests([]);
        }
      }

      if (!paymentsRes.error && Array.isArray(paymentsRes.data)) {
        setMyPaymentRequests(paymentsRes.data as PaymentRequestRow[]);
      }

      if (!roadmapRes.error) {
        setUserRoadmap((roadmapRes.data as UserRoadmapRow | null) ?? null);
      }

      setClockTick(Date.now());
      setLastSyncedAt(new Date().toISOString());
    },
    [fetchAdminQueue]
  );

  const refreshProfile = useCallback(async () => {
    if (supabase && user?.id) {
      await fetchLiveAccountState(user.id);
    } else if (adminToken) {
      await fetchAdminQueueFromServer(adminToken);
    }
  }, [adminToken, fetchAdminQueueFromServer, fetchLiveAccountState, user?.id]);

  // Initial auth bootstrap & onAuthStateChange listener
  useEffect(() => {
    const client = supabase;
    if (!client) {
      setLoading(false);
      return;
    }

    let active = true;

    const bootstrap = async () => {
      const { data } = await client.auth.getSession();
      if (!active) return;
      setSession(data.session);
      if (data.session?.user?.id) {
        await fetchLiveAccountState(data.session.user.id);
      } else {
        setProfile(null);
        setUserRoadmap(null);
        setMyPaymentRequests([]);
        setAdminPaymentRequests([]);
      }
      if (active) setLoading(false);
    };

    void bootstrap();

    const { data: listener } = client.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (!nextSession?.user?.id) {
        cleanupChannels();
        setProfile(null);
        setUserRoadmap(null);
        setMyPaymentRequests([]);
        setAdminPaymentRequests([]);
        setLoading(false);
        return;
      }
      // Always re-fetch live profile on every auth state change
      void fetchLiveAccountState(nextSession.user.id).finally(() => {
        if (active) setLoading(false);
      });
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
      cleanupChannels();
    };
  }, [cleanupChannels, fetchLiveAccountState]);

  // Re-fetch live profile on browser tab refocus (visibilitychange / focus)
  useEffect(() => {
    if (!supabase || !user?.id) return;

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void fetchLiveAccountState(user.id);
      }
    };
    const handleFocus = () => {
      void fetchLiveAccountState(user.id);
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);

    // Minute-level expiry check while tab remains open
    const interval = window.setInterval(() => {
      setClockTick(Date.now());
    }, 60_000);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
      window.clearInterval(interval);
    };
  }, [fetchLiveAccountState, user?.id]);

  // Scoped user Realtime channel (profiles UPDATE + payment_requests INSERT/UPDATE)
  useEffect(() => {
    if (!supabase || !user?.id) return;

    if (userChannelRef.current) {
      void supabase.removeChannel(userChannelRef.current);
      userChannelRef.current = null;
    }

    const channel = supabase
      .channel(`cadence-user-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${user.id}`,
        },
        (payload) => {
          const updated = payload.new as ProfileRow;
          if (updated && updated.id === user.id) {
            setProfile(updated);
            setClockTick(Date.now());
            setLastSyncedAt(new Date().toISOString());
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'payment_requests',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const row = payload.new as PaymentRequestRow;
          if (row && row.user_id === user.id) {
            setMyPaymentRequests((prev) => upsertPaymentRequest(prev, row));
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'payment_requests',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const row = payload.new as PaymentRequestRow;
          if (row && row.user_id === user.id) {
            setMyPaymentRequests((prev) => upsertPaymentRequest(prev, row));
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'user_roadmaps',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const row = payload.new as UserRoadmapRow;
          if (row && row.user_id === user.id) {
            setUserRoadmap(row);
            setLastSyncedAt(new Date().toISOString());
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'user_roadmaps',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const row = payload.new as UserRoadmapRow;
          if (row && row.user_id === user.id) {
            setUserRoadmap(row);
            setLastSyncedAt(new Date().toISOString());
          }
        }
      )
      .subscribe();

    userChannelRef.current = channel;

    return () => {
      if (supabase && userChannelRef.current) {
        void supabase.removeChannel(userChannelRef.current);
        userChannelRef.current = null;
      }
    };
  }, [user?.id]);

  // Admin unfiltered Realtime channel for live pending InstaPay queue
  useEffect(() => {
    if (!supabase || !user?.id || !isAdmin) {
      if (supabase && adminChannelRef.current) {
        void supabase.removeChannel(adminChannelRef.current);
        adminChannelRef.current = null;
      }
      return;
    }

    const adminChannel = supabase
      .channel(`cadence-admin-queue-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'payment_requests',
        },
        (payload) => {
          const row = payload.new as PaymentRequestRow;
          if (row?.id) {
            setAdminPaymentRequests((prev) => upsertPaymentRequest(prev, row));
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'payment_requests',
        },
        (payload) => {
          const row = payload.new as PaymentRequestRow;
          if (row?.id) {
            setAdminPaymentRequests((prev) => upsertPaymentRequest(prev, row));
          }
        }
      )
      .subscribe();

    adminChannelRef.current = adminChannel;

    return () => {
      if (supabase && adminChannelRef.current) {
        void supabase.removeChannel(adminChannelRef.current);
        adminChannelRef.current = null;
      }
    };
  }, [isAdmin, user?.id]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return { error: 'Supabase is not configured yet.' };
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error?.message ?? null };
  }, []);

  const signUp = useCallback(async (email: string, password: string, fullName: string) => {
    if (!supabase) return { error: 'Supabase is not configured yet.' };
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName.trim() },
      },
    });
    if (error) return { error: error.message };
    const needsConfirmation = !data.session;
    return { error: null, needsConfirmation };
  }, []);

  const loginWithAdminPassword = useCallback(
    async (password: string): Promise<{ error: string | null; needsClaim?: boolean }> => {
      try {
        const res = await fetch('/api/admin/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password }),
        });
        const data = (await res.json().catch(() => null)) as
          | { token?: string; mode?: AdminAuthMode; supabaseServiceConfigured?: boolean; error?: string; needsClaim?: boolean }
          | null;
        if (!res.ok || !data?.token) {
          return {
            error: data?.error || 'Incorrect admin password.',
            needsClaim: Boolean(data?.needsClaim),
          };
        }
        setAdminToken(data.token);
        if (data.mode) setAdminAuthMode(data.mode);
        setSupabaseServiceConfigured(Boolean(data.supabaseServiceConfigured));
        await fetchAdminQueueFromServer(data.token);
        return { error: null };
      } catch {
        return { error: 'Could not reach the server to verify the admin password.' };
      }
    },
    [fetchAdminQueueFromServer]
  );

  const claimFirstRunAdminPassword = useCallback(
    async (password: string): Promise<{ error: string | null }> => {
      try {
        const res = await fetch('/api/admin/auth/claim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password }),
        });
        const data = (await res.json().catch(() => null)) as
          | { token?: string; mode?: AdminAuthMode; supabaseServiceConfigured?: boolean; error?: string }
          | null;
        if (!res.ok || !data?.token) {
          return { error: data?.error || 'Could not claim the admin password.' };
        }
        setAdminToken(data.token);
        setAdminAuthMode('claimed');
        setSupabaseServiceConfigured(Boolean(data.supabaseServiceConfigured));
        await fetchAdminQueueFromServer(data.token);
        return { error: null };
      } catch {
        return { error: 'Could not reach the server to save the admin password.' };
      }
    },
    [fetchAdminQueueFromServer]
  );

  const logoutAdminPasscode = useCallback(async () => {
    const token = adminToken;
    setAdminToken(null);
    setAdminNotice(null);
    if (profile?.role !== 'admin') {
      setAdminPaymentRequests([]);
    }
    if (token) {
      await fetch('/api/admin/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => undefined);
    }
  }, [adminToken, profile?.role]);

  const signOut = useCallback(async () => {
    cleanupChannels();
    await logoutAdminPasscode();
    setProfile(null);
    setUserRoadmap(null);
    setMyPaymentRequests([]);
    setAdminPaymentRequests([]);
    setSession(null);
    if (supabase) {
      await supabase.auth.signOut();
    }
  }, [cleanupChannels, logoutAdminPasscode]);

  const submitInstaPayRequest = useCallback(
    async ({ fullName, phoneNumber, referenceCode, receiptFile }: SubmitPaymentInput) => {
      if (!supabase || !user?.id) {
        return { error: 'You must be signed in to submit a payment request.' };
      }

      const trimmedName = fullName.trim();
      const trimmedPhone = phoneNumber.trim();
      if (trimmedName.length < 2) {
        return { error: 'Please enter the full name used on your InstaPay transfer.' };
      }
      if (!/^[+\d\s\-()]{8,25}$/.test(trimmedPhone)) {
        return { error: 'Please enter a valid mobile or InstaPay phone number.' };
      }

      let receiptPath: string | null = null;
      let receiptFileName: string | null = null;

      if (receiptFile) {
        const allowed = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
        if (!allowed.includes(receiptFile.type)) {
          return { error: 'Receipt must be a PNG, JPG, WebP image, or PDF.' };
        }
        if (receiptFile.size > 10 * 1024 * 1024) {
          return { error: 'Receipt file must be smaller than 10 MB.' };
        }
        const safeExt = receiptFile.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'png';
        const objectPath = `${user.id}/${Date.now()}.${safeExt}`;
        const uploadRes = await supabase.storage
          .from('receipts')
          .upload(objectPath, receiptFile, { upsert: false, contentType: receiptFile.type });
        if (uploadRes.error) {
          return { error: `Receipt upload failed: ${uploadRes.error.message}` };
        }
        receiptPath = uploadRes.data.path;
        receiptFileName = receiptFile.name;
      }

      // RLS & BEFORE INSERT trigger enforce user_id = auth.uid(), amount_egp = 350, and status = 'pending'
      const insertRes = await supabase
        .from('payment_requests')
        .insert({
          user_id: user.id,
          full_name: trimmedName,
          phone_number: trimmedPhone,
          reference_code: referenceCode?.trim() || null,
          amount_egp: 350,
          receipt_path: receiptPath,
          receipt_file_name: receiptFileName,
          status: 'pending',
        })
        .select('*')
        .single();

      if (insertRes.error) {
        return { error: insertRes.error.message };
      }

      const created = insertRes.data as PaymentRequestRow;
      setMyPaymentRequests((prev) => upsertPaymentRequest(prev, created));
      return { error: null, request: created };
    },
    [user?.id]
  );

  const approvePayment = useCallback(async (requestId: string) => {
    if (profile?.role === 'admin' && supabase) {
      const { data, error } = await supabase.rpc('approve_instapay_payment', {
        request_id: requestId,
      });
      if (error) return { error: error.message };
      if (data) {
        setAdminPaymentRequests((prev) => upsertPaymentRequest(prev, data as PaymentRequestRow));
      } else {
        await fetchAdminQueue();
      }
      return { error: null };
    }
    if (adminToken) {
      const res = await fetch(`/api/admin/payment-requests/${encodeURIComponent(requestId)}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = (await res.json().catch(() => null)) as { item?: PaymentRequestRow; error?: string } | null;
      if (!res.ok) return { error: data?.error || 'Could not approve request.' };
      if (data?.item) setAdminPaymentRequests((prev) => upsertPaymentRequest(prev, data.item!));
      return { error: null };
    }
    return { error: 'Admin privileges required.' };
  }, [adminToken, fetchAdminQueue, profile?.role]);

  const rejectPayment = useCallback(
    async (requestId: string, reason?: string) => {
      if (profile?.role === 'admin' && supabase) {
        const { data, error } = await supabase.rpc('reject_instapay_payment', {
          request_id: requestId,
          reason: reason?.trim() || null,
        });
        if (error) return { error: error.message };
        if (data) {
          setAdminPaymentRequests((prev) => upsertPaymentRequest(prev, data as PaymentRequestRow));
        } else {
          await fetchAdminQueue();
        }
        return { error: null };
      }
      if (adminToken) {
        const res = await fetch(`/api/admin/payment-requests/${encodeURIComponent(requestId)}/reject`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ reason: reason?.trim() || null }),
        });
        const data = (await res.json().catch(() => null)) as { item?: PaymentRequestRow; error?: string } | null;
        if (!res.ok) return { error: data?.error || 'Could not reject request.' };
        if (data?.item) setAdminPaymentRequests((prev) => upsertPaymentRequest(prev, data.item!));
        return { error: null };
      }
      return { error: 'Admin privileges required.' };
    },
    [adminToken, fetchAdminQueue, profile?.role]
  );

  const getReceiptSignedUrl = useCallback(async (path: string) => {
    if (!path) return null;
    if (profile?.role === 'admin' && supabase) {
      const { data, error } = await supabase.storage
        .from('receipts')
        .createSignedUrl(path, 300);
      if (error || !data?.signedUrl) return null;
      return data.signedUrl;
    }
    if (adminToken) {
      const res = await fetch(
        `/api/admin/receipts/signed-url?path=${encodeURIComponent(path)}`,
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );
      const data = (await res.json().catch(() => null)) as { url?: string } | null;
      return res.ok && data?.url ? data.url : null;
    }
    return null;
  }, [adminToken, profile?.role]);

  const syncLearningProgress = useCallback(
    async (patch: UpdateProgressPatch) => {
      if (!supabase || !user?.id) return;
      // Only non-privileged learning fields — never touches role, access_status, or access_expires_at
      const { data, error } = await supabase
        .from('profiles')
        .update(patch)
        .eq('id', user.id)
        .select('*')
        .single();
      if (!error && data) {
        setProfile(data as ProfileRow);
      }
    },
    [user?.id]
  );

  const saveUserRoadmap = useCallback(
    async (cefrLevel: CEFRLevel, roadmap: PersonalizedRoadmap): Promise<{ error: string | null }> => {
      if (!supabase || !user?.id) {
        return { error: null };
      }
      const nowIso = new Date().toISOString();
      const { data, error } = await supabase
        .from('user_roadmaps')
        .upsert(
          {
            user_id: user.id,
            cefr_level: cefrLevel,
            roadmap_json: roadmap,
            generated_at: roadmap.generatedAt || nowIso,
            updated_at: nowIso,
          },
          { onConflict: 'user_id' }
        )
        .select('*')
        .single();

      if (error) {
        return { error: error.message };
      }
      if (data) {
        setUserRoadmap(data as UserRoadmapRow);
      }
      return { error: null };
    },
    [user?.id]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      isConfigured: isSupabaseConfigured,
      loading,
      session,
      user,
      profile,
      userRoadmap,
      myPaymentRequests,
      adminPaymentRequests,
      isAdmin,
      hasActiveAccess,
      adminPasscodeActive,
      adminAuthMode,
      supabaseServiceConfigured,
      adminNotice,
      lastSyncedAt,
      authError,
      signIn,
      signUp,
      signOut,
      refreshProfile,
      loginWithAdminPassword,
      claimFirstRunAdminPassword,
      logoutAdminPasscode,
      submitInstaPayRequest,
      approvePayment,
      rejectPayment,
      getReceiptSignedUrl,
      syncLearningProgress,
      saveUserRoadmap,
    }),
    [
      loading,
      session,
      user,
      profile,
      userRoadmap,
      myPaymentRequests,
      adminPaymentRequests,
      isAdmin,
      hasActiveAccess,
      adminPasscodeActive,
      adminAuthMode,
      supabaseServiceConfigured,
      adminNotice,
      lastSyncedAt,
      authError,
      signIn,
      signUp,
      signOut,
      refreshProfile,
      loginWithAdminPassword,
      claimFirstRunAdminPassword,
      logoutAdminPasscode,
      submitInstaPayRequest,
      approvePayment,
      rejectPayment,
      getReceiptSignedUrl,
      syncLearningProgress,
      saveUserRoadmap,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
}
