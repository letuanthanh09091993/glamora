"use client";

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import type { SignupPayload, UserAccount } from "@/lib/auth-types";
import { AppRoutes } from "@/lib/app-routes";
import {
  signInWithPassword,
  signOut as clearSupabaseSession,
  signUpAccount,
  type SignOutOptions,
} from "@/lib/auth/auth-client";
import { updateCurrentUser } from "@/lib/profile-storage";
import { fetchUserAccountById } from "@/lib/supabase/users-repository";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isFetchFailure } from "@/lib/supabase/safe-fetch";

type AuthContextValue = {
  session: Session | null;
  authUser: User | null;
  profile: UserAccount | null;
  loading: boolean;
  signIn: (email: string, password: string) => ReturnType<typeof signInWithPassword>;
  signUp: (payload: SignupPayload) => ReturnType<typeof signUpAccount>;
  signOut: (options?: SignOutOptions) => Promise<void>;
  updateProfile: (partial: Partial<UserAccount>) => ReturnType<typeof updateCurrentUser>;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const signOutInFlightRef = useRef(false);
  const profileFetchGenRef = useRef(0);
  const sessionBootRef = useRef(false);

  const applySession = useCallback(async (next: Session | null) => {
    setSession(next);
    setAuthUser(next?.user ?? null);

    if (!next?.user) {
      profileFetchGenRef.current += 1;
      setProfile(null);
      return;
    }

    const gen = ++profileFetchGenRef.current;
    try {
      const sb = getSupabaseBrowserClient();
      const acc = await fetchUserAccountById(sb, next.user.id, { includePortfolio: false });
      if (gen !== profileFetchGenRef.current) return;
      setProfile(acc);
    } catch (err) {
      if (isFetchFailure(err)) {
        console.warn("[auth] profile fetch failed — Supabase unreachable", err);
      } else {
        console.error("[auth] profile fetch failed", err);
      }
    }
  }, []);

  useEffect(() => {
    let subscription: { unsubscribe: () => void } | undefined;

    try {
      const sb = getSupabaseBrowserClient();

      void sb.auth
        .getSession()
        .then(({ data: { session: initial } }) => {
          sessionBootRef.current = true;
          void applySession(initial);
        })
        .catch((err) => {
          if (isFetchFailure(err)) {
            console.warn("[auth] Supabase unreachable — continuing without session", err);
          } else {
            console.error("[auth] getSession failed", err);
          }
        })
        .finally(() => setLoading(false));

      const {
        data: { subscription: sub },
      } = sb.auth.onAuthStateChange((event, nextSession) => {
        if (event === "INITIAL_SESSION" && sessionBootRef.current) return;
        setLoading(false);
        void applySession(nextSession).catch((err) => {
          if (!isFetchFailure(err)) console.error("[auth] applySession failed", err);
        });
      });
      subscription = sub;
    } catch (err) {
      console.error("[auth] client init failed", err);
      setLoading(false);
    }

    return () => subscription?.unsubscribe();
  }, [applySession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      authUser,
      profile,
      loading,
      signIn: signInWithPassword,
      signUp: signUpAccount,
      async signOut(options?: SignOutOptions) {
        if (signOutInFlightRef.current) return;
        signOutInFlightRef.current = true;

        const redirectTo = options?.redirectTo ?? AppRoutes.home;

        setSession(null);
        setAuthUser(null);
        setProfile(null);
        setLoading(false);

        try {
          await clearSupabaseSession();
        } catch (err) {
          console.error("[auth] signOut failed", err);
        }

        if (redirectTo !== false && typeof window !== "undefined") {
          window.location.assign(redirectTo);
          return;
        }

        signOutInFlightRef.current = false;
      },
      updateProfile: updateCurrentUser,
      async refreshUser() {
        const sb = getSupabaseBrowserClient();
        const {
          data: { session: current },
        } = await sb.auth.getSession();
        await applySession(current);
      },
    }),
    [applySession, authUser, loading, profile, session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }

  return {
    session: ctx.session,
    authUser: ctx.authUser,
    profile: ctx.profile,
    loading: ctx.loading,
    signIn: ctx.signIn,
    signUp: ctx.signUp,
    signOut: ctx.signOut,
    updateProfile: ctx.updateProfile,
    refreshUser: ctx.refreshUser,
    /** @deprecated — use `profile` */
    user: ctx.profile,
    isReady: !ctx.loading,
    hasAuthSession: Boolean(ctx.session),
    isEmailVerified: Boolean(ctx.authUser?.email_confirmed_at),
    login: ctx.signIn,
    logout: ctx.signOut,
  };
}
