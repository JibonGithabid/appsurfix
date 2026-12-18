import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { checkHasAnyAdmin, claimFirstAdmin, verifyAdminMembership } from '../lib/api';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  isAdmin: boolean;
  hasAnyAdmin: boolean | null;
  bootstrapError: string | null;
  bootstrapSchemaMissing: boolean;
  loading: boolean;
  signIn: (email: string, password: string, options?: { allowUnclaimedSession?: boolean }) => Promise<void>;
  signUpForBootstrap: (email: string, password: string) => Promise<{ needsEmailConfirm: boolean }>;
  claimFirstAdminRole: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshAdminStatus: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [hasAnyAdmin, setHasAnyAdmin] = useState<boolean | null>(null);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);
  const [bootstrapSchemaMissing, setBootstrapSchemaMissing] = useState(false);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  const refreshBootstrapState = useCallback(async (): Promise<boolean | null> => {
    if (!supabase) return null;
    const result = await checkHasAnyAdmin();
    setHasAnyAdmin(result.exists);
    setBootstrapError(result.error ?? null);
    setBootstrapSchemaMissing(Boolean(result.schemaMissing));
    return result.exists;
  }, []);

  const checkAdmin = useCallback(async (userId: string | undefined) => {
    if (!userId) {
      setIsAdmin(false);
      return;
    }
    const authorized = await verifyAdminMembership(userId);
    setIsAdmin(authorized);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let active = true;

    Promise.all([
      supabase.auth.getSession(),
      refreshBootstrapState(),
    ]).then(async ([{ data: { session: initialSession } }]) => {
      if (!active) return;
      setSession(initialSession);
      await checkAdmin(initialSession?.user?.id);
      if (active) setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      window.setTimeout(() => {
        checkAdmin(nextSession?.user?.id).finally(() => {
          if (active) setLoading(false);
        });
      }, 0);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [checkAdmin, refreshBootstrapState]);

  const signIn = useCallback(
    async (
      email: string,
      password: string,
      options?: { allowUnclaimedSession?: boolean }
    ) => {
      if (!supabase) {
        throw new Error('Supabase is not configured. Please add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
      }
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        throw new Error(error.message);
      }

      const userId = data.user?.id;
      const [authorized, adminExists] = await Promise.all([
        userId ? verifyAdminMembership(userId) : Promise.resolve(false),
        refreshBootstrapState(),
      ]);

      setSession(data.session);
      setIsAdmin(authorized);

      if (!authorized) {
        const allowClaim = Boolean(options?.allowUnclaimedSession) && adminExists === false;
        if (!allowClaim) {
          await supabase.auth.signOut();
          setSession(null);
          if (adminExists === null) {
            throw new Error(
              'Signed in, but could not verify admin permissions because the database schema is missing or unreachable. Run supabase/migrations/003_first_admin_and_schema_fix.sql in your Supabase SQL Editor.'
            );
          }
          throw new Error('This account is not authorized as an AppSurfix administrator.');
        }
      }
    },
    [refreshBootstrapState]
  );

  const signUpForBootstrap = useCallback(
    async (email: string, password: string): Promise<{ needsEmailConfirm: boolean }> => {
      if (!supabase) {
        throw new Error('Supabase is not configured.');
      }
      const adminExists = await refreshBootstrapState();
      if (adminExists !== false) {
        throw new Error(
          adminExists === true
            ? 'First-admin setup is permanently locked because an administrator already exists.'
            : 'Cannot create first admin until database migrations are applied in Supabase.'
        );
      }

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      });
      if (error) {
        throw new Error(error.message);
      }

      if (data.session) {
        setSession(data.session);
        return { needsEmailConfirm: false };
      }
      return { needsEmailConfirm: true };
    },
    [refreshBootstrapState]
  );

  const claimFirstAdminRole = useCallback(async () => {
    if (!supabase) {
      throw new Error('Supabase is not configured.');
    }
    const {
      data: { session: activeSession },
    } = await supabase.auth.getSession();
    if (!activeSession?.user) {
      throw new Error('Sign in with your Supabase Auth account before claiming administrator access.');
    }

    const claimed = await claimFirstAdmin();
    await refreshBootstrapState();

    if (!claimed) {
      const alreadyMine = await verifyAdminMembership(activeSession.user.id);
      setIsAdmin(alreadyMine);
      if (!alreadyMine) {
        throw new Error(
          'First-admin setup is already locked by another administrator account.'
        );
      }
      return;
    }

    // Re-verify server-side via public.admins RLS query.
    const verified = await verifyAdminMembership(activeSession.user.id);
    if (!verified) {
      throw new Error('Claim succeeded, but admin verification could not be confirmed.');
    }
    setIsAdmin(true);
  }, [refreshBootstrapState]);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setIsAdmin(false);
  }, []);

  const refreshAdminStatus = useCallback(async () => {
    await Promise.all([
      checkAdmin(session?.user?.id),
      refreshBootstrapState(),
    ]);
  }, [checkAdmin, refreshBootstrapState, session?.user?.id]);

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        isAdmin,
        hasAnyAdmin,
        bootstrapError,
        bootstrapSchemaMissing,
        loading,
        signIn,
        signUpForBootstrap,
        claimFirstAdminRole,
        signOut,
        refreshAdminStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
