"use client";

import { useEffect, useState } from "react";
import { FirebaseAuthRepository } from "@/src/infrastructure/repositories/FirebaseAuthRepository";
import { UserProfile } from "@/src/domain/entities/UserProfile";
import { LoginView } from "@/src/presentation/views/LoginView";
import { UnifiedOperationsView } from "@/src/presentation/views/UnifiedOperationsView";

const authRepository = new FirebaseAuthRepository();

export function DashboardView() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void authRepository.ensurePersistence();

    const unsubscribe = authRepository.onAuthStateChanged(async (user) => {
      if (!user) {
        setProfile(null);
        setLoading(false);
        return;
      }

      const data = await authRepository.getProfile(user.uid);
      if (!data) {
        await authRepository.signOut();
        setProfile(null);
        setLoading(false);
        return;
      }

      setProfile(data);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  async function logout() {
    await authRepository.signOut();
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-harbor">
        <p className="text-sm font-semibold text-slate-600">Cargando panel...</p>
      </main>
    );
  }

  if (!profile) {
    return <LoginView />;
  }

  const dashboardBackgroundClass = "bg-[radial-gradient(circle_at_20%_0%,#e8efff_0%,#edf2ff_45%,#f4f7ff_100%)]";

  return (
    <main className={`h-[100dvh] overflow-hidden ${dashboardBackgroundClass} px-4 py-4 md:px-8 md:py-6`}>
      <div className="mx-auto h-full min-h-0 max-w-7xl">
        <UnifiedOperationsView currentUser={profile} onLogout={logout} />
      </div>
    </main>
  );
}
