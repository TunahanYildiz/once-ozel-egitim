'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Users, MessageSquare, Search, RefreshCw, AlertCircle,
  PhoneCall, CheckCircle2, Trash2, Download, Copy, Check
} from 'lucide-react';

interface Appointment {
  id: string | number;
  full_name: string;
  phone: string;
  category: string;
  status: 'new' | 'called' | 'completed' | 'cancelled' | string;
  created_at: string;
}

interface AppointmentsManagerProps {
  onDataChanged?: () => void;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; border: string }> = {
  new: { label: 'Yeni Başvuru', color: 'text-indigo-700', bg: 'bg-indigo-50', border: 'border-indigo-200' },
  called: { label: 'Arandı', color: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200' },
  completed: { label: 'Tamamlandı', color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200' },
  cancelled: { label: 'İptal', color: 'text-slate-600', bg: 'bg-slate-100', border: 'border-slate-200' },
};

function formatWhatsAppUrl(phone?: string): string | null {
  if (!phone) return null;
  const digits = phone.replace(/[^0-9]/g, '');
  if (!digits) return null;
  if (digits.startsWith('90') && digits.length >= 12) return `https://wa.me/${digits}`;
  if (digits.startsWith('0')) return `https://wa.me/90${digits.substring(1)}`;
  if (digits.length === 10) return `https://wa.me/90${digits}`;
  return `https://wa.me/${digits}`;
}

export default function AppointmentsManager({ onDataChanged }: AppointmentsManagerProps) {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | number | null>(null);
  const [deletingId, setDeletingId] = useState<string | number | null>(null);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<Appointment | null>(null);
  const [copiedId, setCopiedId] = useState<string | number | null>(null);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const fetchAppointments = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase
        .from('appointments')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setAppointments(data || []);
    } catch (err: any) {
      setErrorMsg(`Randevu başvuruları yüklenirken hata oluştu: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAppointments();
  }, []);

  const handleStatusChange = async (id: string | number, newStatus: string) => {
    setUpdatingId(id);
    setErrorMsg(null);
    try {
      const { error } = await supabase
        .from('appointments')
        .update({ status: newStatus })
        .eq('id', id);

      if (error) throw error;

      setAppointments(appointments.map(item =>
        item.id === id ? { ...item, status: newStatus } : item
      ));
      onDataChanged?.();
      showSuccess('Başvuru durumu güncellendi.');
    } catch (err: any) {
      setErrorMsg(`Durum güncellenemedi: ${err.message}`);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteItem) return;
    setDeletingId(confirmDeleteItem.id);
    setErrorMsg(null);
    try {
      const { error } = await supabase
        .from('appointments')
        .delete()
        .eq('id', confirmDeleteItem.id);

      if (error) throw error;

      setAppointments(appointments.filter(a => a.id !== confirmDeleteItem.id));
      setConfirmDeleteItem(null);
      onDataChanged?.();
      showSuccess('Başvuru kaydı silindi.');
    } catch (err: any) {
      setErrorMsg(`Silme işlemi başarısız: ${err.message}`);
    } finally {
      setDeletingId(null);
    }
  };

  const handleCopyPhone = async (id: string | number, phone: string) => {
    try {
      await navigator.clipboard.writeText(phone);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleExportCsv = () => {
    if (filteredAppointments.length === 0) return;
    const header = ['Ad Soyad', 'Telefon', 'Konu / Terapi', 'Durum', 'Tarih'];
    const rows = filteredAppointments.map((app) => [
      app.full_name || '',
      app.phone || '',
      app.category || 'Genel Başvuru',
      STATUS_CONFIG[app.status]?.label || app.status,
      app.created_at ? new Date(app.created_at).toLocaleString('tr-TR') : '',
    ]);

    const csv = '\uFEFF' + [header, ...rows]
      .map(cols => cols.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';'))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `randevular-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const filteredAppointments = appointments.filter(item => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      (item.full_name || '').toLowerCase().includes(q) ||
      (item.phone || '').includes(q) ||
      (item.category || '').toLowerCase().includes(q);

    const matchesStatus = statusFilter === 'all' ? true : item.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const filters = [
    { key: 'all', label: `Tümü (${appointments.length})`, activeClass: 'bg-[var(--color-primary)] text-white' },
    { key: 'new', label: `Yeni (${appointments.filter(a => a.status === 'new').length})`, activeClass: 'bg-indigo-600 text-white' },
    { key: 'called', label: `Arandı (${appointments.filter(a => a.status === 'called').length})`, activeClass: 'bg-amber-600 text-white' },
    { key: 'completed', label: `Tamamlandı (${appointments.filter(a => a.status === 'completed').length})`, activeClass: 'bg-emerald-600 text-white' },
    { key: 'cancelled', label: `İptal (${appointments.filter(a => a.status === 'cancelled').length})`, activeClass: 'bg-slate-600 text-white' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            Gelen Randevular &amp; Talepler
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Web sitesi iletişim ve hızlı randevu formlarından gelen danışan başvuruları.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleExportCsv}
            disabled={filteredAppointments.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors disabled:opacity-40 cursor-pointer"
            title="Listeyi Excel uyumlu CSV olarak indir"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV İndir</span>
          </button>

          <button
            onClick={fetchAppointments}
            className="p-2.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            title="Yenile"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="İsim, telefon veya konu ara..."
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] transition-all shadow-xs"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {filters.map((f) => (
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

      {/* List / Table */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <div className="w-8 h-8 border-3 border-[var(--color-primary)]/20 border-t-[var(--color-primary)] rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-500">Talepler yükleniyor...</p>
        </div>
      ) : filteredAppointments.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
          <Users className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-slate-700">Başvuru bulunamadı</p>
          <p className="text-xs text-slate-400">
            {searchQuery || statusFilter !== 'all'
              ? 'Filtre kriterlerine uygun başvuru bulunamadı.'
              : 'Web sitesinden form doldurulduğunda talepler bu ekrana düşecektir.'}
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {filteredAppointments.map((app) => {
              const cfg = STATUS_CONFIG[app.status] || STATUS_CONFIG.new;
              const waUrl = formatWhatsAppUrl(app.phone);
              return (
                <div key={app.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-900 text-sm">{app.full_name || '(İsimsiz)'}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {app.created_at ? new Date(app.created_at).toLocaleString('tr-TR', {
                          year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                        }) : '-'}
                      </div>
                    </div>
                    <button
                      onClick={() => setConfirmDeleteItem(app)}
                      className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                      title="Kaydı Sil"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div>
                    <span className="inline-block bg-slate-100 text-slate-700 font-medium px-2.5 py-1 rounded-lg text-xs">
                      {app.category || 'Genel Başvuru'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                    <a
                      href={`tel:${app.phone}`}
                      className="inline-flex items-center gap-1.5 font-bold text-[var(--color-primary)] font-mono text-xs bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-lg"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      <span>{app.phone}</span>
                    </a>
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-lg"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </a>
                    )}
                    <select
                      value={app.status}
                      disabled={updatingId === app.id}
                      onChange={(e) => handleStatusChange(app.id, e.target.value)}
                      className={`ml-auto font-bold text-xs px-2.5 py-1.5 rounded-xl border cursor-pointer focus:outline-none ${cfg.bg} ${cfg.color} ${cfg.border}`}
                    >
                      <option value="new">Yeni Başvuru</option>
                      <option value="called">Arandı</option>
                      <option value="completed">Tamamlandı</option>
                      <option value="cancelled">İptal Edildi</option>
                    </select>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                  <tr>
                    <th className="py-3.5 px-6">Başvuran</th>
                    <th className="py-3.5 px-6">Telefon &amp; İletişim</th>
                    <th className="py-3.5 px-6">Konu / Terapi</th>
                    <th className="py-3.5 px-6">Tarih</th>
                    <th className="py-3.5 px-6 text-right">Durum &amp; İşlem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredAppointments.map((app) => {
                    const cfg = STATUS_CONFIG[app.status] || STATUS_CONFIG.new;
                    const waUrl = formatWhatsAppUrl(app.phone);

                    return (
                      <tr key={app.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-4 px-6 font-bold text-slate-900 text-sm">
                          {app.full_name || '(İsimsiz)'}
                        </td>

                        <td className="py-4 px-6">
                          <div className="flex items-center gap-1.5">
                            <a
                              href={`tel:${app.phone}`}
                              className="inline-flex items-center gap-1.5 font-bold text-[var(--color-primary)] hover:underline font-mono text-xs bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-lg"
                              title="Doğrudan Ara"
                            >
                              <PhoneCall className="w-3.5 h-3.5" />
                              <span>{app.phone}</span>
                            </a>

                            <button
                              type="button"
                              onClick={() => handleCopyPhone(app.id, app.phone)}
                              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                              title="Numarayı Kopyala"
                            >
                              {copiedId === app.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>

                            {waUrl && (
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                                title="WhatsApp'tan Mesaj At"
                              >
                                <MessageSquare className="w-4 h-4" />
                              </a>
                            )}
                          </div>
                        </td>

                        <td className="py-4 px-6">
                          <span className="bg-slate-100 text-slate-700 font-medium px-2.5 py-1 rounded-lg text-xs">
                            {app.category || 'Genel Başvuru'}
                          </span>
                        </td>

                        <td className="py-4 px-6 text-slate-500 font-medium whitespace-nowrap">
                          {app.created_at ? new Date(app.created_at).toLocaleString('tr-TR', {
                            year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                          }) : '-'}
                        </td>

                        <td className="py-4 px-6 text-right">
                          <div className="inline-flex items-center gap-2">
                            <select
                              value={app.status}
                              disabled={updatingId === app.id}
                              onChange={(e) => handleStatusChange(app.id, e.target.value)}
                              className={`font-bold text-xs px-3 py-1.5 rounded-xl border cursor-pointer focus:outline-none ${cfg.bg} ${cfg.color} ${cfg.border}`}
                            >
                              <option value="new">Yeni Başvuru</option>
                              <option value="called">Arandı</option>
                              <option value="completed">Tamamlandı</option>
                              <option value="cancelled">İptal Edildi</option>
                            </select>

                            <button
                              type="button"
                              onClick={() => setConfirmDeleteItem(app)}
                              disabled={deletingId === app.id}
                              className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                              title="Kaydı Sil"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !deletingId && setConfirmDeleteItem(null)}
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
                <h3 className="text-base font-extrabold text-slate-900">Başvuruyu Sil</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  <strong>{confirmDeleteItem.full_name}</strong> ({confirmDeleteItem.phone}) adlı başvuru kaydını kalıcı olarak silmek istiyor musunuz?
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={!!deletingId}
                onClick={() => setConfirmDeleteItem(null)}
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
