'use client';

import { supabase } from '@/lib/supabase';
import { LogOut, ExternalLink, ShieldCheck, Rocket } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';

interface AdminNavbarProps {
  userEmail: string | null;
  onLogout: () => void;
  hasPendingDeploy?: boolean;
  onGoToDeploy?: () => void;
}

export default function AdminNavbar({
  userEmail,
  onLogout,
  hasPendingDeploy = false,
  onGoToDeploy,
}: AdminNavbarProps) {
  const params = useParams();
  const locale = (params?.locale as string) || 'tr';

  const handleLogout = async () => {
    await supabase.auth.signOut();
    onLogout();
  };

  const userInitial = userEmail ? userEmail.charAt(0).toUpperCase() : 'A';

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
        {/* Brand */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[var(--color-primary)] to-[var(--color-secondary)] flex items-center justify-center text-white shadow-md flex-shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-slate-900 tracking-tight text-base sm:text-lg truncate">
                Önce Özel Eğitim
              </span>
              <span className="bg-emerald-50 text-emerald-700 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full border border-emerald-200 flex-shrink-0">
                Yönetim
              </span>
            </div>
            <span className="text-xs text-slate-400 hidden sm:block">
              İçerik, Galeri ve Danışan Yönetim Paneli
            </span>
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
          {hasPendingDeploy && onGoToDeploy && (
            <button
              onClick={onGoToDeploy}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
              title="Yaptığınız değişiklikleri canlıya almak için tıklayın"
            >
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              <Rocket className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Canlıya Alınacak Değişiklik Var</span>
              <span className="md:hidden">Yayınla</span>
            </button>
          )}

          <Link
            href={`/${locale}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-600 hover:text-[var(--color-primary)] px-2.5 sm:px-3 py-1.5 rounded-xl hover:bg-slate-100 transition-colors"
            title="Siteyi yeni sekmede aç"
          >
            <ExternalLink className="w-4 h-4" />
            <span className="hidden sm:inline">Siteyi Gör</span>
          </Link>

          <div className="h-4 w-px bg-slate-200 hidden sm:block" />

          {userEmail && (
            <div className="hidden lg:flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1">
              <div className="w-6 h-6 rounded-lg bg-[var(--color-primary)] text-white text-xs font-bold flex items-center justify-center">
                {userInitial}
              </div>
              <span className="text-xs text-slate-600 font-medium max-w-[160px] truncate" title={userEmail}>
                {userEmail}
              </span>
            </div>
          )}

          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Çıkış</span>
          </button>
        </div>
      </div>
    </header>
  );
}
