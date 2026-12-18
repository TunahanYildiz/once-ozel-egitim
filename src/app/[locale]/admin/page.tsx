'use client';

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import AdminLogin from '@/components/admin/AdminLogin';
import AdminNavbar from '@/components/admin/AdminNavbar';
import BlogManager from '@/components/admin/BlogManager';
import GalleryManager from '@/components/admin/GalleryManager';
import AppointmentsManager from '@/components/admin/AppointmentsManager';
import DeployManager from '@/components/admin/DeployManager';
import { ALL_TEMPLATES } from '@/components/admin/blogTemplates';
import {
  FileText, Image as ImageIcon, Users, Rocket,
  CheckCircle2, Clock, BellRing, Globe
} from 'lucide-react';

type AdminTab = 'blogs' | 'gallery' | 'appointments' | 'deploy';

interface DashboardStats {
  publishedBlogs: number;
  draftBlogs: number;
  fullMultilingualBlogs: number;
  totalLiveBlogs: number;
  galleryCount: number;
  newAppointments: number;
  totalAppointments: number;
  loaded: boolean;
}

export default function AdminDashboardPage() {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTab>('blogs');
  const [hasPendingDeploy, setHasPendingDeploy] = useState(false);
  const [lastDeployTime, setLastDeployTime] = useState<string | null>(null);
  const [stats, setStats] = useState<DashboardStats>({
    publishedBlogs: 0,
    draftBlogs: 0,
    fullMultilingualBlogs: 0,
    totalLiveBlogs: 0,
    galleryCount: 0,
    newAppointments: 0,
    totalAppointments: 0,
    loaded: false,
  });

  const fetchDashboardStats = useCallback(async () => {
    try {
      const [blogsRes, galleryRes, appointmentsRes] = await Promise.all([
        supabase.from('blog_posts').select('slug, published, title_tr, title_en, title_de, title_ru'),
        supabase.from('gallery_images').select('id', { count: 'exact', head: true }),
        supabase.from('appointments').select('status'),
      ]);

      const dbBlogs = blogsRes.data || [];
      const dbSlugs = new Set(dbBlogs.map((b: any) => b.slug));
      const staticOnlyTemplates = ALL_TEMPLATES.filter((t) => t.published && !dbSlugs.has(t.slug));

      const publishedDb = dbBlogs.filter((b: any) => b.published);
      const draftDb = dbBlogs.filter((b: any) => !b.published);

      const dbFullLang = dbBlogs.filter(
        (b: any) => b.title_tr && b.title_en && b.title_de && b.title_ru
      ).length;
      const staticFullLang = staticOnlyTemplates.filter(
        (t) => t.title_tr && t.title_en && t.title_de && t.title_ru
      ).length;

      const appointments = appointmentsRes.data || [];
      const newAppointments = appointments.filter((a: any) => a.status === 'new').length;

      setStats({
        publishedBlogs: publishedDb.length,
        draftBlogs: draftDb.length,
        fullMultilingualBlogs: dbFullLang + staticFullLang,
        totalLiveBlogs: publishedDb.length + staticOnlyTemplates.length,
        galleryCount: galleryRes.count ?? 0,
        newAppointments,
        totalAppointments: appointments.length,
        loaded: true,
      });
    } catch {
      // Non-critical stats failure
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session) {
      fetchDashboardStats();
      const savedTime = localStorage.getItem('cf_last_deploy_time');
      if (savedTime) setLastDeployTime(savedTime);
      const pending = localStorage.getItem('cf_pending_deploy') === '1';
      setHasPendingDeploy(pending);
    }
  }, [session, fetchDashboardStats]);

  const handleContentChanged = useCallback(() => {
    setHasPendingDeploy(true);
    localStorage.setItem('cf_pending_deploy', '1');
    fetchDashboardStats();
  }, [fetchDashboardStats]);

  const handleAppointmentsChanged = useCallback(() => {
    fetchDashboardStats();
  }, [fetchDashboardStats]);

  const handleDeployTriggered = useCallback((timeStr: string) => {
    setHasPendingDeploy(false);
    setLastDeployTime(timeStr);
    localStorage.removeItem('cf_pending_deploy');
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-3 border-[var(--color-primary)]/20 border-t-[var(--color-primary)] rounded-full animate-spin mx-auto" />
          <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Yönetim Paneli Yükleniyor...
          </p>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <AdminLogin
        onLoginSuccess={() => {
          supabase.auth.getSession().then(({ data: { session } }) => {
            setSession(session);
          });
        }}
      />
    );
  }

  const TABS: {
    key: AdminTab;
    label: string;
    icon: typeof FileText;
    badge?: number | string;
    badgeTone?: 'indigo' | 'amber';
  }[] = [
    { key: 'blogs', label: 'Blog Yazıları', icon: FileText, badge: stats.loaded ? stats.totalLiveBlogs : undefined },
    { key: 'gallery', label: 'Galeri Fotoğrafları', icon: ImageIcon, badge: stats.loaded ? stats.galleryCount : undefined },
    {
      key: 'appointments',
      label: 'Gelen Randevular',
      icon: Users,
      badge: stats.newAppointments > 0 ? stats.newAppointments : undefined,
      badgeTone: 'indigo',
    },
    {
      key: 'deploy',
      label: 'Canlıya Güncelle',
      icon: Rocket,
      badge: hasPendingDeploy ? 'Bekleyen' : undefined,
      badgeTone: 'amber',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Admin Topbar */}
      <AdminNavbar
        userEmail={session?.user?.email || null}
        onLogout={() => setSession(null)}
        hasPendingDeploy={hasPendingDeploy}
        onGoToDeploy={() => setActiveTab('deploy')}
      />

      {/* Admin Subnav / Tabs */}
      <div className="bg-white border-b border-slate-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto py-2.5 scrollbar-hide" aria-label="Yönetim sekmeleri">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[var(--color-primary)] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span
                      className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full leading-none ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : tab.badgeTone === 'indigo'
                          ? 'bg-indigo-600 text-white'
                          : tab.badgeTone === 'amber'
                          ? 'bg-amber-500 text-white'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Main Tab Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex-grow w-full space-y-6">
        {/* Compact KPI Summary Strip */}
        {stats.loaded && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => setActiveTab('blogs')}
              className="text-left bg-white p-4 rounded-2xl border border-slate-200 hover:border-[var(--color-primary)]/40 hover:shadow-sm transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Canlı Makale</span>
                <FileText className="w-4 h-4 text-[var(--color-primary)]" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-black text-slate-900">{stats.totalLiveBlogs}</span>
                {stats.draftBlogs > 0 && (
                  <span className="text-[11px] font-semibold text-amber-600">+{stats.draftBlogs} taslak</span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                <Globe className="w-3 h-3 text-emerald-500" />
                <span>{stats.fullMultilingualBlogs} makale 4 dilde tam</span>
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('appointments')}
              className={`text-left bg-white p-4 rounded-2xl border transition-all cursor-pointer ${
                stats.newAppointments > 0
                  ? 'border-indigo-300 bg-indigo-50/30 hover:border-indigo-400'
                  : 'border-slate-200 hover:border-[var(--color-primary)]/40 hover:shadow-sm'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Yeni Randevu</span>
                <BellRing className={`w-4 h-4 ${stats.newAppointments > 0 ? 'text-indigo-600' : 'text-slate-400'}`} />
              </div>
              <div className="flex items-baseline gap-2">
                <span className={`text-2xl font-black ${stats.newAppointments > 0 ? 'text-indigo-700' : 'text-slate-900'}`}>
                  {stats.newAppointments}
                </span>
                <span className="text-[11px] font-semibold text-slate-400">/ {stats.totalAppointments} toplam</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                {stats.newAppointments > 0 ? 'Geri dönüş bekleyen başvuru' : 'Bekleyen yeni talep yok'}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('gallery')}
              className="text-left bg-white p-4 rounded-2xl border border-slate-200 hover:border-[var(--color-primary)]/40 hover:shadow-sm transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Galeri</span>
                <ImageIcon className="w-4 h-4 text-[var(--color-secondary)]" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-black text-slate-900">{stats.galleryCount}</span>
                <span className="text-[11px] font-semibold text-slate-400">fotoğraf</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">4 kategori altında yayında</p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('deploy')}
              className={`text-left bg-white p-4 rounded-2xl border transition-all cursor-pointer ${
                hasPendingDeploy
                  ? 'border-amber-300 bg-amber-50/40 hover:border-amber-400'
                  : 'border-slate-200 hover:border-[var(--color-primary)]/40 hover:shadow-sm'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Yayın Durumu</span>
                {hasPendingDeploy ? (
                  <Clock className="w-4 h-4 text-amber-600" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                )}
              </div>
              <div className="text-sm font-black text-slate-900 mt-1">
                {hasPendingDeploy ? 'Derleme Bekliyor' : 'Güncel & Yayında'}
              </div>
              <p className="text-[11px] text-slate-500 mt-1 truncate">
                {lastDeployTime ? `Son: ${lastDeployTime}` : 'Cloudflare Pages (SSG)'}
              </p>
            </button>
          </div>
        )}

        {activeTab === 'blogs' && <BlogManager onDataChanged={handleContentChanged} onGoToDeploy={() => setActiveTab('deploy')} />}
        {activeTab === 'gallery' && <GalleryManager onDataChanged={handleContentChanged} />}
        {activeTab === 'appointments' && <AppointmentsManager onDataChanged={handleAppointmentsChanged} />}
        {activeTab === 'deploy' && <DeployManager hasPendingDeploy={hasPendingDeploy} onDeployTriggered={handleDeployTriggered} />}
      </main>
    </div>
  );
}
