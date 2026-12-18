'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Save, ArrowLeft, Upload, Image as ImageIcon, Eye, Code,
  Heading2, Heading3, Bold, Italic, List, ListOrdered, Quote, Link2,
  AlertCircle, CheckCircle2, Sparkles, X, Globe, Calendar,
  ChevronDown, Search, Copy, FileText
} from 'lucide-react';
import Image from 'next/image';
import { ALL_TEMPLATES, BlogPostTemplate } from './blogTemplates';

interface BlogPostData {
  id?: string;
  slug: string;
  cover_url: string | null;
  published: boolean;
  created_at?: string;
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

interface BlogEditorProps {
  initialPost?: BlogPostData | null;
  onBack: () => void;
  onSaveSuccess: () => void;
}

type LangKey = 'tr' | 'en' | 'de' | 'ru';

const LANGUAGES: { key: LangKey; label: string; short: string; flag: string }[] = [
  { key: 'tr', label: 'Türkçe', short: 'TR', flag: '🇹🇷' },
  { key: 'en', label: 'English', short: 'EN', flag: '🇬🇧' },
  { key: 'de', label: 'Deutsch', short: 'DE', flag: '🇩🇪' },
  { key: 'ru', label: 'Русский', short: 'RU', flag: '🇷🇺' },
];

const TR_MAP: Record<string, string> = {
  'ç': 'c', 'Ç': 'c',
  'ğ': 'g', 'Ğ': 'g',
  'ı': 'i', 'I': 'i', 'İ': 'i',
  'ö': 'o', 'Ö': 'o',
  'ş': 's', 'Ş': 's',
  'ü': 'u', 'Ü': 'u',
};

function sanitizeSlugInput(text: string): string {
  return text
    .split('')
    .map(c => TR_MAP[c] || c)
    .join('')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-{2,}/g, '-');
}

function finalizeSlug(text: string): string {
  return sanitizeSlugInput(text).replace(/^-+|-+$/g, '');
}

export default function BlogEditor({ initialPost, onBack, onSaveSuccess }: BlogEditorProps) {
  const isEditing = !!initialPost?.id;

  const [slug, setSlug] = useState(initialPost?.slug || '');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(Boolean(initialPost?.slug));
  const [coverUrl, setCoverUrl] = useState(initialPost?.cover_url || '');
  const [published, setPublished] = useState(initialPost?.published ?? true);
  const [createdAt, setCreatedAt] = useState(
    initialPost?.created_at
      ? new Date(initialPost.created_at).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0]
  );

  const [currentLang, setCurrentLang] = useState<LangKey>('tr');

  const [titleTr, setTitleTr] = useState(initialPost?.title_tr || '');
  const [summaryTr, setSummaryTr] = useState(initialPost?.summary_tr || '');
  const [contentTr, setContentTr] = useState(initialPost?.content_tr || '');

  const [titleEn, setTitleEn] = useState(initialPost?.title_en || '');
  const [summaryEn, setSummaryEn] = useState(initialPost?.summary_en || '');
  const [contentEn, setContentEn] = useState(initialPost?.content_en || '');

  const [titleDe, setTitleDe] = useState(initialPost?.title_de || '');
  const [summaryDe, setSummaryDe] = useState(initialPost?.summary_de || '');
  const [contentDe, setContentDe] = useState(initialPost?.content_de || '');

  const [titleRu, setTitleRu] = useState(initialPost?.title_ru || '');
  const [summaryRu, setSummaryRu] = useState(initialPost?.summary_ru || '');
  const [contentRu, setContentRu] = useState(initialPost?.content_ru || '');

  const [activeTab, setActiveTab] = useState<'editor' | 'preview'>(
    initialPost && !initialPost.id ? 'preview' : 'editor'
  );
  const [uploadingImage, setUploadingImage] = useState(false);
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [showUnsavedModal, setShowUnsavedModal] = useState(false);
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const templateMenuRef = useRef<HTMLDivElement>(null);

  // Close template dropdown on outside click
  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (templateMenuRef.current && !templateMenuRef.current.contains(e.target as Node)) {
        setTemplateMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const getActiveTitle = () => {
    switch (currentLang) {
      case 'tr': return titleTr;
      case 'en': return titleEn;
      case 'de': return titleDe;
      case 'ru': return titleRu;
    }
  };

  const getActiveSummary = () => {
    switch (currentLang) {
      case 'tr': return summaryTr;
      case 'en': return summaryEn;
      case 'de': return summaryDe;
      case 'ru': return summaryRu;
    }
  };

  const getActiveContent = () => {
    switch (currentLang) {
      case 'tr': return contentTr;
      case 'en': return contentEn;
      case 'de': return contentDe;
      case 'ru': return contentRu;
    }
  };

  const setActiveTitle = (val: string) => {
    setIsDirty(true);
    switch (currentLang) {
      case 'tr':
        setTitleTr(val);
        if (!isEditing && !slugManuallyEdited) {
          setSlug(finalizeSlug(val));
        }
        break;
      case 'en': setTitleEn(val); break;
      case 'de': setTitleDe(val); break;
      case 'ru': setTitleRu(val); break;
    }
  };

  const setActiveSummary = (val: string) => {
    setIsDirty(true);
    switch (currentLang) {
      case 'tr': setSummaryTr(val); break;
      case 'en': setSummaryEn(val); break;
      case 'de': setSummaryDe(val); break;
      case 'ru': setSummaryRu(val); break;
    }
  };

  const setActiveContent = (val: string) => {
    setIsDirty(true);
    switch (currentLang) {
      case 'tr': setContentTr(val); break;
      case 'en': setContentEn(val); break;
      case 'de': setContentDe(val); break;
      case 'ru': setContentRu(val); break;
    }
  };

  const isLangFilled = (lang: LangKey) => {
    switch (lang) {
      case 'tr': return Boolean(titleTr.trim() && contentTr.trim());
      case 'en': return Boolean(titleEn.trim() && contentEn.trim());
      case 'de': return Boolean(titleDe.trim() && contentDe.trim());
      case 'ru': return Boolean(titleRu.trim() && contentRu.trim());
    }
  };

  const insertTag = (openTag: string, closeTag: string, placeholder = '') => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;
    const selected = text.substring(start, end) || placeholder;

    const replacement = `${openTag}${selected}${closeTag}`;
    const newContent = text.substring(0, start) + replacement + text.substring(end);

    setActiveContent(newContent);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(
        start + openTag.length,
        start + openTag.length + selected.length
      );
    }, 10);
  };

  const insertSnippet = (snippet: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;

    const newContent = text.substring(0, start) + snippet + text.substring(end);
    setActiveContent(newContent);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + snippet.length, start + snippet.length);
    }, 10);
  };

  const uploadImageFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Lütfen sadece görsel dosyası (PNG, JPG, WebP) seçiniz.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('Görsel boyutu 10MB dan küçük olmalıdır.');
      return;
    }

    setUploadingImage(true);
    setErrorMsg(null);

    try {
      const fileExt = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const cleanFileName = file.name
        .replace(/\.[^/.]+$/, '')
        .replace(/[^a-zA-Z0-9_-]/g, '_');
      const uniqueFileName = `blog/${Date.now()}-${cleanFileName}.${fileExt}`;

      const { error } = await supabase.storage
        .from('gallery_photos')
        .upload(uniqueFileName, file, { cacheControl: '3600', upsert: false });

      if (error) throw error;

      const { data: publicUrlData } = supabase.storage
        .from('gallery_photos')
        .getPublicUrl(uniqueFileName);

      setCoverUrl(publicUrlData.publicUrl);
      setIsDirty(true);
      setSuccessMsg('Kapak görseli başarıyla yüklendi!');
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      setErrorMsg(`Görsel yüklenemedi: ${err.message}`);
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) await uploadImageFile(file);
  };

  const handleImageDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingImage(false);
    const file = e.dataTransfer.files?.[0];
    if (file) await uploadImageFile(file);
  };

  const loadTemplate = (template: BlogPostTemplate) => {
    setSlug(template.slug);
    setSlugManuallyEdited(true);
    setCoverUrl(template.cover_url);
    setPublished(template.published);
    if (template.created_at) {
      setCreatedAt(new Date(template.created_at).toISOString().split('T')[0]);
    }
    setTitleTr(template.title_tr);
    setSummaryTr(template.summary_tr);
    setContentTr(template.content_tr);
    setTitleEn(template.title_en);
    setSummaryEn(template.summary_en);
    setContentEn(template.content_en);
    setTitleDe(template.title_de);
    setSummaryDe(template.summary_de);
    setContentDe(template.content_de);
    setTitleRu(template.title_ru);
    setSummaryRu(template.summary_ru);
    setContentRu(template.content_ru);
    setActiveTab('preview');
    setTemplateMenuOpen(false);
    setIsDirty(true);
    setSuccessMsg(`"${template.badge}" 4 dilli uzman makalesi editöre yüklendi.`);
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  const copyTurkishToCurrentLang = () => {
    if (currentLang === 'tr') return;
    setActiveTitle(titleTr);
    setActiveSummary(summaryTr);
    setActiveContent(contentTr);
    setSuccessMsg('Türkçe yapı kopyalandı, şimdi çeviriyi düzenleyebilirsiniz.');
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const handleSave = useCallback(async () => {
    const cleanSlug = finalizeSlug(slug);
    if (!titleTr.trim()) {
      setErrorMsg('Lütfen en azından Türkçe başlığı doldurunuz.');
      setCurrentLang('tr');
      return;
    }
    if (!cleanSlug) {
      setErrorMsg('Lütfen geçerli bir URL uzantısı (slug) belirleyiniz.');
      setCurrentLang('tr');
      return;
    }
    if (!contentTr.trim()) {
      setErrorMsg('Lütfen Türkçe yazı içeriğini doldurunuz.');
      setCurrentLang('tr');
      return;
    }

    setSlug(cleanSlug);
    setSaving(true);
    setErrorMsg(null);

    const postPayload = {
      slug: cleanSlug,
      cover_url: coverUrl.trim() || null,
      published,
      created_at: createdAt ? new Date(`${createdAt}T09:00:00.000Z`).toISOString() : new Date().toISOString(),
      title_tr: titleTr.trim(),
      summary_tr: summaryTr.trim() || null,
      content_tr: contentTr.trim(),
      title_en: titleEn.trim() || null,
      summary_en: summaryEn.trim() || null,
      content_en: contentEn.trim() || null,
      title_de: titleDe.trim() || null,
      summary_de: summaryDe.trim() || null,
      content_de: contentDe.trim() || null,
      title_ru: titleRu.trim() || null,
      summary_ru: summaryRu.trim() || null,
      content_ru: contentRu.trim() || null,
    };

    try {
      if (isEditing && initialPost?.id) {
        const { error } = await supabase
          .from('blog_posts')
          .update(postPayload)
          .eq('id', initialPost.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('blog_posts')
          .insert([postPayload]);

        if (error) throw error;
      }

      setIsDirty(false);
      setSuccessMsg(isEditing ? 'Yazı başarıyla güncellendi!' : 'Yeni yazı başarıyla kaydedildi!');
      setTimeout(() => {
        onSaveSuccess();
      }, 900);
    } catch (err: any) {
      if (err?.code === '23505' || err?.message?.includes('duplicate key')) {
        setErrorMsg('Bu URL uzantısı (slug) başka bir yazıda zaten kullanılıyor. Lütfen farklı bir URL belirleyin.');
      } else {
        setErrorMsg(`Kayıt başarısız: ${err.message}`);
      }
    } finally {
      setSaving(false);
    }
  }, [
    slug, titleTr, summaryTr, contentTr, titleEn, summaryEn, contentEn,
    titleDe, summaryDe, contentDe, titleRu, summaryRu, contentRu,
    coverUrl, published, createdAt, isEditing, initialPost?.id, onSaveSuccess
  ]);

  // Ctrl+S / Cmd+S shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (!saving) handleSave();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSave, saving]);

  const handleBackClick = () => {
    if (isDirty) {
      setShowUnsavedModal(true);
    } else {
      onBack();
    }
  };

  // Live SEO & Content Metrics for active language
  const activeTitle = getActiveTitle();
  const activeSummary = getActiveSummary();
  const activeContent = getActiveContent();
  const plainText = activeContent.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const wordCount = plainText ? plainText.split(' ').length : 0;
  const readingMinutes = Math.max(1, Math.round(wordCount / 200));
  const headingCount = (activeContent.match(/<h[23][^>]*>/gi) || []).length;
  const titleLen = activeTitle.trim().length;
  const summaryLen = activeSummary.trim().length;

  const titleStatus =
    titleLen === 0 ? 'empty' : titleLen >= 40 && titleLen <= 70 ? 'good' : 'warn';
  const summaryStatus =
    summaryLen === 0 ? 'empty' : summaryLen >= 110 && summaryLen <= 165 ? 'good' : 'warn';

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            onClick={handleBackClick}
            className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            title="Geri Dön"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">
                {isEditing ? 'Yazıyı Düzenle' : 'Yeni Blog Yazısı Oluştur'}
              </h1>
              {isDirty && (
                <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                  Kaydedilmemiş
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              {isEditing ? `ID: ${initialPost?.id}` : '4 dil destekli SEO uyumlu makale oluşturun (Ctrl+S ile kaydedin).'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {!isEditing && (
            <div className="relative" ref={templateMenuRef}>
              <button
                type="button"
                onClick={() => setTemplateMenuOpen(v => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>Şablondan Yükle ({ALL_TEMPLATES.length})</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${templateMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {templateMenuOpen && (
                <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-40 max-h-80 overflow-y-auto">
                  <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100">
                    Hazır 4 Dilli Klinik Şablonlar
                  </div>
                  {ALL_TEMPLATES.map((tmpl) => (
                    <button
                      key={tmpl.slug}
                      type="button"
                      onClick={() => loadTemplate(tmpl)}
                      className="w-full text-left px-3.5 py-2.5 hover:bg-amber-50/70 transition-colors border-b border-slate-50 last:border-0 cursor-pointer"
                    >
                      <div className="text-xs font-bold text-slate-900">{tmpl.badge}</div>
                      <div className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{tmpl.title_tr}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <label className="flex items-center gap-2 cursor-pointer bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
            <input
              type="checkbox"
              checked={published}
              onChange={(e) => {
                setPublished(e.target.checked);
                setIsDirty(true);
              }}
              className="w-4 h-4 text-[var(--color-primary)] rounded focus:ring-[var(--color-primary)] cursor-pointer"
            />
            <span className="text-xs font-bold text-slate-700">
              {published ? 'Yayında' : 'Taslak'}
            </span>
          </label>

          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--color-primary)] hover:bg-[var(--color-primary)]/90 text-white text-sm font-bold rounded-xl shadow-sm transition-all disabled:opacity-50 cursor-pointer"
          >
            {saving ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>{isEditing ? 'Güncellemeleri Kaydet' : 'Yazıyı Kaydet'}</span>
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
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-3 text-emerald-700 text-sm">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Language Selector Bar */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-[var(--color-primary)]" />
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">İçerik Dili:</span>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto">
          {LANGUAGES.map(lang => {
            const filled = isLangFilled(lang.key);
            const active = currentLang === lang.key;

            return (
              <button
                key={lang.key}
                type="button"
                onClick={() => setCurrentLang(lang.key)}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-[var(--color-primary)] text-white shadow-sm'
                    : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                <span>{lang.flag}</span>
                <span>{lang.label}</span>
                <span
                  className={`w-2 h-2 rounded-full ${
                    filled
                      ? active ? 'bg-emerald-300' : 'bg-emerald-500'
                      : active ? 'bg-white/30' : 'bg-slate-300'
                  }`}
                  title={filled ? 'İçerik girilmiş' : 'Henüz doldurulmadı'}
                />
              </button>
            );
          })}

          {currentLang !== 'tr' && !activeContent && contentTr && (
            <button
              type="button"
              onClick={copyTurkishToCurrentLang}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer ml-1"
              title="HTML başlık/paragraf yapısını Türkçe içerikten kopyala"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>TR Yapısını Kopyala</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content (2 Columns) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Title & Slug Card */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2 gap-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                  Başlık ({LANGUAGES.find(l => l.key === currentLang)?.label}) {currentLang === 'tr' && <span className="text-rose-500">*</span>}
                </label>
                <span className={`text-[11px] font-semibold ${
                  titleStatus === 'good' ? 'text-emerald-600' : titleStatus === 'warn' ? 'text-amber-600' : 'text-slate-400'
                }`}>
                  {titleLen} karakter {titleLen > 0 && '(ideal: 40-70)'}
                </span>
              </div>
              <input
                type="text"
                value={activeTitle}
                onChange={(e) => setActiveTitle(e.target.value)}
                placeholder={`${LANGUAGES.find(l => l.key === currentLang)?.label} başlık yazın...`}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-semibold text-base focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] transition-all"
              />
            </div>

            {currentLang === 'tr' && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                    URL Uzantısı (Slug) <span className="text-rose-500">*</span>
                  </label>
                  {titleTr && (
                    <button
                      type="button"
                      onClick={() => {
                        setSlug(finalizeSlug(titleTr));
                        setSlugManuallyEdited(false);
                        setIsDirty(true);
                      }}
                      className="text-[11px] font-semibold text-[var(--color-primary)] hover:underline cursor-pointer"
                    >
                      Başlıktan Otomatik Üret
                    </button>
                  )}
                </div>
                <div className="flex items-center">
                  <span className="bg-slate-100 border border-r-0 border-slate-200 px-3 py-2.5 rounded-l-xl text-xs text-slate-500 font-mono">
                    /blog/
                  </span>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => {
                      setSlug(sanitizeSlugInput(e.target.value));
                      setSlugManuallyEdited(true);
                      setIsDirty(true);
                    }}
                    onBlur={() => setSlug(finalizeSlug(slug))}
                    placeholder="otizmde-erken-tani"
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-r-xl text-slate-800 font-mono text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] transition-all"
                  />
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-2 gap-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                  Kısa Özet / Meta Açıklama ({LANGUAGES.find(l => l.key === currentLang)?.label})
                </label>
                <span className={`text-[11px] font-semibold ${
                  summaryStatus === 'good' ? 'text-emerald-600' : summaryStatus === 'warn' ? 'text-amber-600' : 'text-slate-400'
                }`}>
                  {summaryLen} / 160 karakter
                </span>
              </div>
              <textarea
                value={activeSummary}
                onChange={(e) => setActiveSummary(e.target.value)}
                rows={2}
                placeholder="1-2 cümlelik kısa özet (kartlarda ve Google arama sonuçlarında görünür)..."
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] transition-all"
              />
            </div>
          </div>

          {/* Editor & Preview Card */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 bg-slate-50/70">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('editor')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    activeTab === 'editor'
                      ? 'bg-white text-[var(--color-primary)] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Code className="w-3.5 h-3.5" />
                  <span>Editör ({currentLang.toUpperCase()})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('preview')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    activeTab === 'preview'
                      ? 'bg-white text-[var(--color-primary)] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Canlı Önizleme</span>
                </button>
              </div>

              <span className="text-[11px] text-slate-500 font-medium hidden sm:inline">
                {wordCount} kelime • ~{readingMinutes} dk okuma
              </span>
            </div>

            {activeTab === 'editor' && (
              <div className="flex flex-wrap items-center gap-1 p-2 bg-slate-100/60 border-b border-slate-200 text-slate-700">
                <button
                  type="button"
                  onClick={() => insertTag('<h2>', '</h2>', 'Büyük Ara Başlık')}
                  className="p-1.5 hover:bg-white hover:shadow-xs rounded-lg transition-all text-xs font-bold flex items-center gap-1 px-2 cursor-pointer"
                  title="Başlık 2 (H2)"
                >
                  <Heading2 className="w-4 h-4" />
                  <span>H2</span>
                </button>
                <button
                  type="button"
                  onClick={() => insertTag('<h3>', '</h3>', 'Küçük Alt Başlık')}
                  className="p-1.5 hover:bg-white hover:shadow-xs rounded-lg transition-all text-xs font-bold flex items-center gap-1 px-2 cursor-pointer"
                  title="Başlık 3 (H3)"
                >
                  <Heading3 className="w-4 h-4" />
                  <span>H3</span>
                </button>
                <div className="h-4 w-px bg-slate-300 mx-1" />
                <button
                  type="button"
                  onClick={() => insertTag('<strong>', '</strong>', 'kalın metin')}
                  className="p-1.5 hover:bg-white hover:shadow-xs rounded-lg transition-all cursor-pointer"
                  title="Kalın (Bold)"
                >
                  <Bold className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => insertTag('<em>', '</em>', 'italik metin')}
                  className="p-1.5 hover:bg-white hover:shadow-xs rounded-lg transition-all cursor-pointer"
                  title="İtalik"
                >
                  <Italic className="w-4 h-4" />
                </button>
                <div className="h-4 w-px bg-slate-300 mx-1" />
                <button
                  type="button"
                  onClick={() => insertSnippet('\n<ul>\n  <li>Madde 1</li>\n  <li>Madde 2</li>\n  <li>Madde 3</li>\n</ul>\n')}
                  className="p-1.5 hover:bg-white hover:shadow-xs rounded-lg transition-all cursor-pointer"
                  title="Madde Listesi"
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => insertSnippet('\n<ol>\n  <li>Adım 1</li>\n  <li>Adım 2</li>\n  <li>Adım 3</li>\n</ol>\n')}
                  className="p-1.5 hover:bg-white hover:shadow-xs rounded-lg transition-all cursor-pointer"
                  title="Numaralı Liste"
                >
                  <ListOrdered className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => insertTag('<blockquote>', '</blockquote>', 'Önemli klinik not veya uzman alıntısı...')}
                  className="p-1.5 hover:bg-white hover:shadow-xs rounded-lg transition-all cursor-pointer"
                  title="Alıntı"
                >
                  <Quote className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => insertTag('<a href="https://onceozelegitim.com/tr/egitimlerimiz" target="_blank" rel="noopener noreferrer">', '</a>', 'Bağlantı Metni')}
                  className="p-1.5 hover:bg-white hover:shadow-xs rounded-lg transition-all cursor-pointer"
                  title="Link Ekle"
                >
                  <Link2 className="w-4 h-4" />
                </button>
                <div className="h-4 w-px bg-slate-300 mx-1" />
                <button
                  type="button"
                  onClick={() => insertSnippet('<p>Yeni paragraf metni buraya gelecek.</p>\n\n')}
                  className="px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  + Paragraf
                </button>
              </div>
            )}

            {activeTab === 'editor' ? (
              <div className="p-4">
                <textarea
                  ref={textareaRef}
                  value={activeContent}
                  onChange={(e) => setActiveContent(e.target.value)}
                  rows={18}
                  placeholder={`<p>${LANGUAGES.find(l => l.key === currentLang)?.label} makalenin giriş paragrafı...</p>`}
                  className="w-full p-4 font-mono text-sm leading-relaxed text-slate-800 bg-slate-50/50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] transition-all"
                />
              </div>
            ) : (
              <div className="p-6 sm:p-8 bg-white min-h-[400px]">
                <div className="max-w-2xl mx-auto">
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--color-primary)] mb-4 leading-tight">
                    {activeTitle || 'Yazı Başlığı'}
                  </h1>
                  {activeSummary && (
                    <p className="text-base text-slate-500 mb-6 font-medium leading-relaxed">
                      {activeSummary}
                    </p>
                  )}
                  {coverUrl && (
                    <div className="relative w-full aspect-[21/9] rounded-2xl overflow-hidden mb-8 bg-slate-100">
                      <Image
                        src={coverUrl}
                        alt="Kapak"
                        fill
                        className="object-cover"
                      />
                    </div>
                  )}
                  <div
                    className="space-y-4 text-slate-700 leading-relaxed text-base [&>h2]:text-2xl [&>h2]:font-bold [&>h2]:text-[var(--color-primary)] [&>h2]:mt-6 [&>h2]:mb-2 [&>h3]:text-xl [&>h3]:font-bold [&>h3]:text-[var(--color-primary)] [&>h3]:mt-4 [&>h3]:mb-2 [&>p]:mb-3 [&>ul]:list-disc [&>ul]:pl-6 [&>ul]:mb-3 [&>ol]:list-decimal [&>ol]:pl-6 [&>ol]:mb-3 [&>blockquote]:border-l-4 [&>blockquote]:border-[var(--color-secondary)] [&>blockquote]:pl-4 [&>blockquote]:py-2 [&>blockquote]:my-4 [&>blockquote]:bg-slate-50 [&>blockquote]:rounded-r-xl [&>blockquote]:italic [&>a]:text-[var(--color-secondary)] [&>a]:underline [&>strong]:font-bold [&>em]:italic"
                    dangerouslySetInnerHTML={{ __html: activeContent || '<p class="text-slate-400 italic">İçerik henüz girilmedi...</p>' }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar: Cover, SEO Preview, Date */}
        <div className="space-y-6">
          {/* Cover Image Card */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[var(--color-primary)]" />
              <span>Kapak Görseli</span>
            </h3>

            {coverUrl ? (
              <div className="relative group rounded-xl overflow-hidden border border-slate-200 aspect-video bg-slate-100">
                <Image
                  src={coverUrl}
                  alt="Kapak Önizleme"
                  fill
                  className="object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    setCoverUrl('');
                    setIsDirty(true);
                  }}
                  className="absolute top-2 right-2 p-1.5 bg-black/70 hover:bg-rose-600 text-white rounded-lg transition-colors sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
                  title="Görseli Kaldır"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setIsDraggingImage(true); }}
                onDragLeave={() => setIsDraggingImage(false)}
                onDrop={handleImageDrop}
                className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all group ${
                  isDraggingImage
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/5'
                    : 'border-slate-200 hover:border-[var(--color-primary)] hover:bg-slate-50/50'
                }`}
              >
                <Upload className={`w-8 h-8 mx-auto mb-2 transition-colors ${isDraggingImage ? 'text-[var(--color-primary)]' : 'text-slate-400 group-hover:text-[var(--color-primary)]'}`} />
                <p className="text-xs font-bold text-slate-700">Fotoğraf Seç veya Buraya Sürükle</p>
                <p className="text-[10px] text-slate-400 mt-1">PNG, JPG, WebP (Maks. 10MB)</p>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
            />

            {uploadingImage && (
              <div className="flex items-center justify-center gap-2 text-xs text-[var(--color-primary)] font-bold py-2 bg-slate-50 rounded-xl">
                <div className="w-3.5 h-3.5 border-2 border-[var(--color-primary)]/30 border-t-[var(--color-primary)] rounded-full animate-spin" />
                <span>Görsel yükleniyor...</span>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                veya Doğrudan Görsel Bağlantısı:
              </label>
              <input
                type="text"
                value={coverUrl}
                onChange={(e) => {
                  setCoverUrl(e.target.value);
                  setIsDirty(true);
                }}
                placeholder="/images/... veya https://..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)] font-mono"
              />
            </div>
          </div>

          {/* Live SEO Analyzer & Google Snippet Preview */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Search className="w-4 h-4 text-[var(--color-primary)]" />
              <span>SEO Kontrol & Google Önizleme</span>
            </h3>

            {/* Google SERP Preview */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="text-[11px] text-emerald-700 font-mono truncate">
                onceozelegitim.com/{currentLang}/blog/{slug || 'makale-url'}
              </div>
              <div className="text-sm font-bold text-blue-700 line-clamp-2 leading-snug">
                {activeTitle ? `${activeTitle} | Önce Özel Eğitim` : 'Makale Başlığı | Önce Özel Eğitim'}
              </div>
              <div className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                {activeSummary || 'Kısa özet girildiğinde Google arama sonuçlarında burada görüntülenecektir.'}
              </div>
            </div>

            {/* SEO Checklist */}
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Başlık uzunluğu</span>
                <span className={`font-bold ${titleStatus === 'good' ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {titleLen} krk {titleStatus === 'good' ? '✓' : '!'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Meta özet</span>
                <span className={`font-bold ${summaryStatus === 'good' ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {summaryLen} krk {summaryStatus === 'good' ? '✓' : '!'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">İçerik derinliği</span>
                <span className={`font-bold ${wordCount >= 400 ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {wordCount} kelime {wordCount >= 400 ? '✓' : '(en az 400 önerilir)'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">H2 / H3 alt başlık</span>
                <span className={`font-bold ${headingCount >= 3 ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {headingCount} adet {headingCount >= 3 ? '✓' : ''}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                <span className="text-slate-600">4 Dil Tamamlanma</span>
                <span className="font-bold text-slate-800">
                  {LANGUAGES.filter(l => isLangFilled(l.key)).length} / 4 dil
                </span>
              </div>
            </div>
          </div>

          {/* Publish Date Card */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[var(--color-primary)]" />
              <span>Yayın Tarihi</span>
            </h3>

            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                Yayınlanma Tarihi:
              </label>
              <input
                type="date"
                value={createdAt}
                onChange={(e) => {
                  setCreatedAt(e.target.value);
                  setIsDirty(true);
                }}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
              />
              <p className="text-[10px] text-slate-400 mt-1">
                Yazının sitede ve arama motorlarında görüneceği yayın tarihi.
              </p>
            </div>
          </div>

          {/* Quick Tips */}
          <div className="bg-gradient-to-br from-[var(--color-primary)]/5 to-[var(--color-secondary)]/10 p-5 rounded-2xl border border-[var(--color-secondary)]/20 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--color-primary)]">
              <FileText className="w-4 h-4 text-[var(--color-secondary)]" />
              <span>4 Dil & Kısayol İpucu</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Üstteki <strong>TR, EN, DE, RU</strong> sekmelerinden her dilin içeriğini ayrı yönetebilirsiniz. Düzenleme sırasında <strong>Ctrl+S</strong> ile hızlıca kaydedebilirsiniz.
            </p>
          </div>
        </div>
      </div>

      {/* Unsaved Changes Modal */}
      {showUnsavedModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowUnsavedModal(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-extrabold text-slate-900">Kaydedilmemiş Değişiklikler</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Yaptığınız değişiklikler henüz kaydedilmedi. Listeye dönerseniz bu düzenlemeler kaybolacaktır.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowUnsavedModal(false)}
                className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
              >
                Düzenlemeye Devam Et
              </button>
              <button
                type="button"
                onClick={onBack}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors cursor-pointer"
              >
                Kaydetmeden Çık
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
