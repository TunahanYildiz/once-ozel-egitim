'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import BlogEditor from './BlogEditor';
import { ALL_TEMPLATES, BlogPostTemplate } from './blogTemplates';
import {
  Plus, Search, Edit3, Trash2, Calendar, CheckCircle2,
  Clock, AlertCircle, FileText, ExternalLink, RefreshCw,
  Sparkles, ChevronDown, ChevronUp, Globe, BookOpen, Rocket
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams } from 'next/navigation';

interface BlogPost {
  id: string;
  slug: string;
  cover_url: string | null;
  published: boolean;
  created_at: string;
  title_tr: string;
  summary_tr: string;
  content_tr: string;
  title_en?: string | null;
  summary_en?: string | null;
  content_en?: string | null;
  title_de?: string | null;
  summary_de?: string | null;
  content_de?: string | null;
  title_ru?: string | null;
  summary_ru?: string | null;
  content_ru?: string | null;
}

interface BlogManagerProps {
  onDataChanged?: () => void;
  onGoToDeploy?: () => void;
}

type StatusFilter = 'all' | 'published' | 'draft' | 'missing_lang';

function estimateReadingMinutes(html?: string | null): number {
  if (!html) return 1;
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const words = text ? text.split(' ').length : 0;
  return Math.max(1, Math.round(words / 200));
}

function getLanguageStatus(post: BlogPost) {
  return [
    { code: 'TR', filled: Boolean(post.title_tr?.trim() && post.content_tr?.trim()) },
    { code: 'EN', filled: Boolean(post.title_en?.trim() && post.content_en?.trim()) },
    { code: 'DE', filled: Boolean(post.title_de?.trim() && post.content_de?.trim()) },
    { code: 'RU', filled: Boolean(post.title_ru?.trim() && post.content_ru?.trim()) },
  ];
}

export default function BlogManager({ onDataChanged, onGoToDeploy }: BlogManagerProps) {
  const params = useParams();
  const locale = (params?.locale as string) || 'tr';

  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [editingPost, setEditingPost] = useState<BlogPost | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeletePost, setConfirmDeletePost] = useState<BlogPost | null>(null);
  const [addingSlug, setAddingSlug] = useState<string | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  const fetchPosts = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase
        .from('blog_posts')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setPosts(data || []);
    } catch (err: any) {
      setErrorMsg(`Yazılar yüklenirken hata oluştu: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPosts();
  }, []);

  // Şablon makalesini Supabase veritabanına aktar (düzenlenebilir hale getir)
  const handleQuickAddTemplate = async (template: BlogPostTemplate) => {
    setAddingSlug(template.slug);
    setErrorMsg(null);
    try {
      const { badge, tagline, id, created_at, ...postData } = template;
      const { error } = await supabase.from('blog_posts').insert([{
        ...postData,
        created_at: created_at || new Date().toISOString(),
      }]);

      if (error) throw error;
      await fetchPosts();
      onDataChanged?.();
      showSuccess(`"${template.badge}" makalesi veritabanına aktarıldı. Artık panelden düzenleyebilirsiniz.`);
    } catch (err: any) {
      setErrorMsg(`Yazı aktarılırken hata oluştu: ${err.message}`);
    } finally {
      setAddingSlug(null);
    }
  };

  // Hızlı yayınlama / taslağa alma
  const togglePublish = async (post: BlogPost) => {
    const newStatus = !post.published;
    setErrorMsg(null);
    try {
      const { error } = await supabase
        .from('blog_posts')
        .update({ published: newStatus })
        .eq('id', post.id);

      if (error) throw error;
      setPosts(posts.map(p => p.id === post.id ? { ...p, published: newStatus } : p));
      onDataChanged?.();
      showSuccess(newStatus ? `"${post.title_tr}" yayına alındı.` : `"${post.title_tr}" taslağa alındı.`);
    } catch (err: any) {
      setErrorMsg(`Durum güncellenemedi: ${err.message}`);
    }
  };

  // Yazı Silme
  const handleConfirmDelete = async () => {
    if (!confirmDeletePost) return;
    const { id, title_tr } = confirmDeletePost;

    setDeletingId(id);
    setErrorMsg(null);
    try {
      const { error } = await supabase
        .from('blog_posts')
        .delete()
        .eq('id', id);

      if (error) throw error;
      setPosts(posts.filter(p => p.id !== id));
      setConfirmDeletePost(null);
      onDataChanged?.();
      showSuccess(`"${title_tr}" başarıyla silindi.`);
    } catch (err: any) {
      setErrorMsg(`Silme işlemi başarısız: ${err.message}`);
    } finally {
      setDeletingId(null);
    }
  };

  if (isCreatingNew || editingPost) {
    return (
      <BlogEditor
        initialPost={editingPost}
        onBack={() => {
          setIsCreatingNew(false);
          setEditingPost(null);
        }}
        onSaveSuccess={() => {
          setIsCreatingNew(false);
          setEditingPost(null);
          fetchPosts();
          onDataChanged?.();
        }}
      />
    );
  }

  const missingLangCount = posts.filter((p) => {
    const langs = getLanguageStatus(p);
    return langs.some((l) => !l.filled);
  }).length;

  const filteredPosts = posts.filter(post => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      (post.title_tr || '').toLowerCase().includes(q) ||
      (post.title_en || '').toLowerCase().includes(q) ||
      (post.slug || '').toLowerCase().includes(q);

    if (!matchesSearch) return false;

    if (statusFilter === 'published') return post.published;
    if (statusFilter === 'draft') return !post.published;
    if (statusFilter === 'missing_lang') {
      return getLanguageStatus(post).some((l) => !l.filled);
    }
    return true;
  });

  const unaddedTemplates = ALL_TEMPLATES.filter(
    (template: BlogPostTemplate) => !posts.some((p) => p.slug === template.slug)
  );

  return (
    <div className="space-y-6">
      {/* Header & New Post Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            Blog Yazıları
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Veritabanında <strong>{posts.length}</strong> kayıtlı makale ve <strong>{unaddedTemplates.length}</strong> statik hazır şablon bulunuyor.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchPosts}
            className="p-2.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            title="Listeyi Yenile"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={() => setIsCreatingNew(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--color-primary)] hover:bg-[var(--color-primary)]/90 text-white font-bold text-sm rounded-xl shadow-sm transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Yeni Yazı Ekle</span>
          </button>
        </div>
      </div>

      {/* Notifications */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-rose-700 text-sm">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3 text-emerald-800 text-sm">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
          {onGoToDeploy && (
            <button
              onClick={onGoToDeploy}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
            >
              <Rocket className="w-3.5 h-3.5" />
              <span>Canlıya Al</span>
            </button>
          )}
        </div>
      )}

      {/* Statik / Hazır 4 Dilli Uzman Makaleleri (Collapsible) */}
      {unaddedTemplates.length > 0 && (
        <div className="bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-amber-500/5 border border-amber-200 rounded-2xl p-5 shadow-xs">
          <button
            type="button"
            onClick={() => setShowTemplates(v => !v)}
            className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center font-bold text-sm shadow-xs flex-shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm font-bold text-slate-900">
                    Kod Tabanlı 4 Dilli Uzman Makaleleri ({unaddedTemplates.length})
                  </h2>
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                    Sitede Aktif Yayında
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-0.5">
                  Bu makaleler sitede 4 dilde canlı olarak yayınlanmaktadır. Panelden düzenlemek isterseniz veritabanına aktarabilirsiniz.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 text-xs font-bold text-amber-800 bg-white/80 border border-amber-200 px-3 py-1.5 rounded-xl flex-shrink-0">
              <span>{showTemplates ? 'Gizle' : 'Göster'}</span>
              {showTemplates ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </div>
          </button>

          {showTemplates && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mt-4 pt-4 border-t border-amber-200/70">
              {unaddedTemplates.map((template) => (
                <div
                  key={template.slug}
                  className="bg-white p-4 rounded-xl border border-amber-200 shadow-xs flex flex-col justify-between hover:border-amber-400 hover:shadow-md transition-all group"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="inline-block px-2.5 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[11px] font-bold">
                        {template.badge}
                      </span>
                      <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                        TR • EN • DE • RU
                      </span>
                    </div>
                    <h3 className="text-xs font-bold text-slate-900 line-clamp-2 mb-1.5 group-hover:text-amber-700 transition-colors">
                      {template.title_tr}
                    </h3>
                    <p className="text-[11px] text-slate-500 line-clamp-2 mb-3">
                      {template.tagline}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    <Link
                      href={`/${locale}/blog/${template.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors"
                      title="Canlı Sitede Gör"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>

                    <button
                      onClick={() => setEditingPost(template as unknown as BlogPost)}
                      className="flex-1 py-2 px-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer"
                      title="Editörde incele"
                    >
                      <span>İncele</span>
                    </button>

                    <button
                      onClick={() => handleQuickAddTemplate(template)}
                      disabled={addingSlug === template.slug}
                      className="flex-1 py-2 px-2.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-xs font-bold rounded-lg shadow-xs transition-all flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                      title="Supabase veritabanına aktararak düzenlenebilir yap"
                    >
                      {addingSlug === template.slug ? (
                        <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      <span>DB&apos;ye Aktar</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Başlık veya URL ara..."
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] transition-all shadow-xs"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {(
            [
              { key: 'all', label: `Tümü (${posts.length})`, activeClass: 'bg-[var(--color-primary)] text-white' },
              { key: 'published', label: `Yayında (${posts.filter(p => p.published).length})`, activeClass: 'bg-emerald-600 text-white' },
              { key: 'draft', label: `Taslak (${posts.filter(p => !p.published).length})`, activeClass: 'bg-amber-600 text-white' },
              { key: 'missing_lang', label: `Eksik Çeviri (${missingLangCount})`, activeClass: 'bg-rose-600 text-white' },
            ] as const
          ).map((f) => (
            <button
              key={f.key}
              onClick={() => setStatusFilter(f.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                statusFilter === f.key
                  ? f.activeClass
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Post List */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <div className="w-8 h-8 border-3 border-[var(--color-primary)]/20 border-t-[var(--color-primary)] rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-500">Yazılar yükleniyor...</p>
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mx-auto">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-800">Yazı bulunamadı</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1">
              {searchQuery || statusFilter !== 'all'
                ? 'Seçtiğiniz arama veya filtre kriterlerine uygun makale bulunamadı.'
                : 'İlk blog yazınızı eklemek için "Yeni Yazı Ekle" butonuna tıklayın.'}
            </p>
          </div>
          {!searchQuery && statusFilter === 'all' && (
            <button
              onClick={() => setIsCreatingNew(true)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--color-primary)] hover:underline cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Hemen Bir Yazı Oluştur</span>
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="divide-y divide-slate-100">
            {filteredPosts.map((post) => {
              const langStatus = getLanguageStatus(post);
              const readMin = estimateReadingMinutes(post.content_tr);
              return (
                <div
                  key={post.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  {/* Left: Thumbnail & Info */}
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="relative w-24 h-16 rounded-xl overflow-hidden bg-slate-100 flex-shrink-0 border border-slate-200">
                      {post.cover_url ? (
                        <Image
                          src={post.cover_url}
                          alt={post.title_tr || 'Kapak'}
                          fill
                          className="object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-300">
                          <FileText className="w-6 h-6" />
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => setEditingPost(post)}
                          className="text-left text-sm sm:text-base font-bold text-slate-900 hover:text-[var(--color-primary)] transition-colors cursor-pointer"
                        >
                          {post.title_tr || '(Başlıksız)'}
                        </button>

                        {post.published ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Yayında</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                            <Clock className="w-3 h-3" />
                            <span>Taslak</span>
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-400 font-mono truncate">
                        /{locale}/blog/{post.slug}
                      </p>

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 pt-0.5">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          {new Date(post.created_at).toLocaleDateString('tr-TR', {
                            year: 'numeric', month: 'short', day: 'numeric'
                          })}
                        </span>

                        <span className="flex items-center gap-1">
                          <BookOpen className="w-3 h-3 text-slate-400" />
                          {readMin} dk okuma
                        </span>

                        {/* 4-Language Completion Badges */}
                        <span className="inline-flex items-center gap-1" title="Dil çeviri durumu">
                          <Globe className="w-3 h-3 text-slate-400 mr-0.5" />
                          {langStatus.map((l) => (
                            <span
                              key={l.code}
                              className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold tracking-wide border ${
                                l.filled
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-slate-100 text-slate-400 border-slate-200 line-through'
                              }`}
                              title={l.filled ? `${l.code} çevirisi mevcut` : `${l.code} çevirisi eksik`}
                            >
                              {l.code}
                            </span>
                          ))}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Actions */}
                  <div className="flex items-center gap-2 self-end sm:self-auto flex-shrink-0">
                    <Link
                      href={`/${locale}/blog/${post.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 text-slate-400 hover:text-[var(--color-primary)] hover:bg-slate-100 rounded-xl transition-colors"
                      title="Canlı Sitede Gör"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </Link>

                    <button
                      onClick={() => togglePublish(post)}
                      className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-colors border cursor-pointer ${
                        post.published
                          ? 'text-amber-700 bg-amber-50 border-amber-200 hover:bg-amber-100'
                          : 'text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
                      }`}
                    >
                      {post.published ? 'Taslağa Al' : 'Yayınla'}
                    </button>

                    <button
                      onClick={() => setEditingPost(post)}
                      className="p-2 text-slate-600 hover:text-[var(--color-primary)] hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                      title="Düzenle"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => setConfirmDeletePost(post)}
                      disabled={deletingId === post.id}
                      className="p-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
                      title="Sil"
                    >
                      {deletingId === post.id ? (
                        <div className="w-4 h-4 border-2 border-rose-600/30 border-t-rose-600 rounded-full animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Inline Delete Confirmation Modal */}
      {confirmDeletePost && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !deletingId && setConfirmDeletePost(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center flex-shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Yazıyı Sil</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  <strong>&ldquo;{confirmDeletePost.title_tr}&rdquo;</strong> başlıklı yazıyı silmek istediğinize emin misiniz? Bu işlem geri alınamaz.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={!!deletingId}
                onClick={() => setConfirmDeletePost(null)}
                className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="button"
                disabled={!!deletingId}
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
              >
                {deletingId ? 'Siliniyor...' : 'Evet, Sil'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
