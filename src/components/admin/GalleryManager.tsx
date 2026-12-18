'use client';

import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Upload, Trash2, Camera, RefreshCw, AlertCircle,
  CheckCircle2, Plus, ZoomIn, X
} from 'lucide-react';
import Image from 'next/image';

interface GalleryItem {
  id?: string | number;
  image_url: string;
  category: string;
  sort_order?: number;
}

interface GalleryManagerProps {
  onDataChanged?: () => void;
}

const CATEGORIES = [
  { key: 'terapi', label: 'Terapi Odaları' },
  { key: 'egitim', label: 'Eğitim Sınıfları' },
  { key: 'mekan', label: 'Merkez & Mekan' },
  { key: 'etkinlik', label: 'Etkinlikler & Sosyal' },
];

function extractStoragePath(imageUrl: string): string | null {
  const marker = '/storage/v1/object/public/gallery_photos/';
  const idx = imageUrl.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(imageUrl.substring(idx + marker.length));
}

export default function GalleryManager({ onDataChanged }: GalleryManagerProps) {
  const [images, setImages] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState('hepsi');
  const [uploadCategory, setUploadCategory] = useState('terapi');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ current: number; total: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [deletingUrl, setDeletingUrl] = useState<string | null>(null);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<GalleryItem | null>(null);
  const [previewItem, setPreviewItem] = useState<GalleryItem | null>(null);
  const [updatingCategoryUrl, setUpdatingCategoryUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const fetchGallery = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase
        .from('gallery_images')
        .select('*')
        .order('sort_order', { ascending: true });

      if (error) throw error;
      setImages(data || []);
    } catch (err: any) {
      setErrorMsg(`Galeri fotoğrafları yüklenirken hata oluştu: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGallery();
  }, []);

  const uploadFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) {
      setErrorMsg('Lütfen geçerli görsel dosyaları seçiniz.');
      return;
    }

    setUploading(true);
    setUploadProgress({ current: 0, total: files.length });
    setErrorMsg(null);
    setSuccessMsg(null);

    let successCount = 0;
    let skippedCount = 0;

    try {
      for (let i = 0; i < files.length; i++) {
        setUploadProgress({ current: i + 1, total: files.length });
        const file = files[i];
        if (file.size > 15 * 1024 * 1024) {
          skippedCount++;
          continue;
        }

        const fileExt = file.name.split('.').pop()?.toLowerCase() || 'jpg';
        const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
        const filePath = `gallery/${Date.now()}-${i}-${cleanName}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from('gallery_photos')
          .upload(filePath, file);

        if (uploadError) {
          console.error('Upload error:', uploadError);
          continue;
        }

        const { data: publicUrlData } = supabase.storage
          .from('gallery_photos')
          .getPublicUrl(filePath);

        const imageUrl = publicUrlData.publicUrl;

        const { error: dbError } = await supabase
          .from('gallery_images')
          .insert([{
            image_url: imageUrl,
            category: uploadCategory,
            sort_order: images.length + successCount + 1,
          }]);

        if (!dbError) {
          successCount++;
        }
      }

      if (successCount > 0) {
        const extra = skippedCount > 0 ? ` (${skippedCount} dosya 15MB sınırını aştığı için atlandı)` : '';
        showSuccess(`${successCount} adet fotoğraf galeriye başarıyla eklendi!${extra}`);
        await fetchGallery();
        onDataChanged?.();
      } else {
        setErrorMsg('Fotoğraflar yüklenirken bir hata oluştu.');
      }
    } catch (err: any) {
      setErrorMsg(`Hata: ${err.message}`);
    } finally {
      setUploading(false);
      setUploadProgress(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await uploadFiles(e.target.files);
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (!uploading && e.dataTransfer.files?.length) {
      await uploadFiles(e.dataTransfer.files);
    }
  };

  const handleCategoryChange = async (item: GalleryItem, newCategory: string) => {
    setUpdatingCategoryUrl(item.image_url);
    setErrorMsg(null);
    try {
      let query = supabase.from('gallery_images').update({ category: newCategory });
      if (item.id) {
        query = query.eq('id', item.id);
      } else {
        query = query.eq('image_url', item.image_url);
      }
      const { error } = await query;
      if (error) throw error;

      setImages(images.map(img =>
        img.image_url === item.image_url ? { ...img, category: newCategory } : img
      ));
      onDataChanged?.();
      showSuccess('Fotoğraf kategorisi güncellendi.');
    } catch (err: any) {
      setErrorMsg(`Kategori güncellenemedi: ${err.message}`);
    } finally {
      setUpdatingCategoryUrl(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteItem) return;
    const item = confirmDeleteItem;
    setDeletingUrl(item.image_url);
    setErrorMsg(null);
    try {
      let query = supabase.from('gallery_images').delete();
      if (item.id) {
        query = query.eq('id', item.id);
      } else {
        query = query.eq('image_url', item.image_url);
      }

      const { error } = await query;
      if (error) throw error;

      // Best-effort storage cleanup if uploaded to gallery_photos bucket
      const storagePath = extractStoragePath(item.image_url);
      if (storagePath && storagePath.startsWith('gallery/')) {
        await supabase.storage.from('gallery_photos').remove([storagePath]).catch(() => {});
      }

      setImages(images.filter(img => img.image_url !== item.image_url));
      setConfirmDeleteItem(null);
      onDataChanged?.();
      showSuccess('Fotoğraf galeriden silindi.');
    } catch (err: any) {
      setErrorMsg(`Silme işlemi başarısız: ${err.message}`);
    } finally {
      setDeletingUrl(null);
    }
  };

  const filteredImages = activeFilter === 'hepsi'
    ? images
    : images.filter(img => img.category === activeFilter);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            Galeri Yönetimi
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Merkezinizin sınıflarını, terapi odalarını ve etkinlik fotoğraflarını yönetin.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchGallery}
            className="p-2.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            title="Yenile"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Upload Box Card */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
          <Plus className="w-4 h-4 text-[var(--color-primary)]" />
          <span>Yeni Fotoğraf Yükle</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
          <div className="sm:col-span-1">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
              Kategori Seçin
            </label>
            <select
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value)}
              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
            >
              {CATEGORIES.map(cat => (
                <option key={cat.key} value={cat.key}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
              Dosya Seçimi veya Sürükle-Bırak
            </label>
            <div
              onClick={() => !uploading && fileInputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl py-3 px-4 text-center cursor-pointer transition-all flex items-center justify-center gap-3 group ${
                isDragging
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/5'
                  : 'border-slate-200 hover:border-[var(--color-primary)] hover:bg-slate-50'
              }`}
            >
              <Upload className={`w-5 h-5 transition-colors ${isDragging ? 'text-[var(--color-primary)]' : 'text-slate-400 group-hover:text-[var(--color-primary)]'}`} />
              <span className="text-xs font-bold text-slate-700">
                {uploading && uploadProgress
                  ? `Yükleniyor (${uploadProgress.current} / ${uploadProgress.total})...`
                  : 'Fotoğrafları Seçin veya Buraya Sürükleyin (Toplu Yükleme)'}
              </span>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileUpload}
              disabled={uploading}
              className="hidden"
            />
          </div>
        </div>

        {uploading && (
          <div className="flex items-center justify-center gap-2 text-xs font-bold text-[var(--color-primary)] py-2 bg-slate-50 rounded-xl">
            <div className="w-4 h-4 border-2 border-[var(--color-primary)]/30 border-t-[var(--color-primary)] rounded-full animate-spin" />
            <span>
              Fotoğraflar yükleniyor ({uploadProgress?.current || 1} / {uploadProgress?.total || 1}), lütfen bekleyin...
            </span>
          </div>
        )}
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

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          onClick={() => setActiveFilter('hepsi')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeFilter === 'hepsi'
              ? 'bg-[var(--color-primary)] text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          Hepsi ({images.length})
        </button>
        {CATEGORIES.map(cat => {
          const count = images.filter(img => img.category === cat.key).length;
          return (
            <button
              key={cat.key}
              onClick={() => setActiveFilter(cat.key)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeFilter === cat.key
                  ? 'bg-[var(--color-primary)] text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <span>{cat.label}</span>
              <span className="text-[10px] opacity-75 font-mono">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Gallery Grid */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <div className="w-8 h-8 border-3 border-[var(--color-primary)]/20 border-t-[var(--color-primary)] rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-500">Galeri yükleniyor...</p>
        </div>
      ) : filteredImages.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
          <Camera className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-slate-700">Bu kategoride fotoğraf bulunamadı</p>
          <p className="text-xs text-slate-400">Yukarıdaki panelden bu kategori için fotoğraf yükleyebilirsiniz.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filteredImages.map((img, idx) => {
            const catLabel = CATEGORIES.find(c => c.key === img.category)?.label || img.category;
            return (
              <div
                key={img.id || img.image_url || idx}
                className="group relative bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col"
              >
                <div
                  className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden cursor-pointer"
                  onClick={() => setPreviewItem(img)}
                >
                  <Image
                    src={img.image_url}
                    alt={catLabel}
                    fill
                    className="object-cover group-hover:scale-105 transition-transform duration-300"
                    sizes="(max-width: 768px) 50vw, 25vw"
                  />
                  <div className="absolute top-2 right-2 p-1.5 bg-black/50 text-white rounded-lg sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                    <ZoomIn className="w-3.5 h-3.5" />
                  </div>
                </div>

                {/* Always-accessible Footer Controls (works great on mobile too) */}
                <div className="p-2.5 flex items-center justify-between gap-2 bg-white border-t border-slate-100">
                  <select
                    value={img.category}
                    disabled={updatingCategoryUrl === img.image_url}
                    onChange={(e) => handleCategoryChange(img, e.target.value)}
                    className="flex-1 min-w-0 text-[11px] font-bold text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)] cursor-pointer"
                    title="Kategoriyi Değiştir"
                  >
                    {CATEGORIES.map(c => (
                      <option key={c.key} value={c.key}>{c.label}</option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => setConfirmDeleteItem(img)}
                    disabled={deletingUrl === img.image_url}
                    className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors disabled:opacity-50 cursor-pointer flex-shrink-0"
                    title="Fotoğrafı Sil"
                  >
                    {deletingUrl === img.image_url ? (
                      <div className="w-3.5 h-3.5 border-2 border-rose-600/30 border-t-rose-600 rounded-full animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Preview Lightbox Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setPreviewItem(null)}
        >
          <button
            type="button"
            onClick={() => setPreviewItem(null)}
            className="absolute top-4 right-4 p-2.5 bg-white/10 hover:bg-white/20 text-white rounded-full transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="relative max-w-4xl w-full max-h-[85vh]" onClick={(e) => e.stopPropagation()}>
            <Image
              src={previewItem.image_url}
              alt={previewItem.category}
              width={1200}
              height={900}
              className="w-full h-auto max-h-[85vh] object-contain rounded-2xl"
            />
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !deletingUrl && setConfirmDeleteItem(null)}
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
                <h3 className="text-base font-extrabold text-slate-900">Fotoğrafı Sil</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Bu fotoğrafı galeriden kalıcı olarak silmek istediğinizden emin misiniz?
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={!!deletingUrl}
                onClick={() => setConfirmDeleteItem(null)}
                className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="button"
                disabled={!!deletingUrl}
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
              >
                {deletingUrl ? 'Siliniyor...' : 'Evet, Sil'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
