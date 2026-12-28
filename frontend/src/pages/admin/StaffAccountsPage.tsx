import React, { useEffect, useState, useCallback } from 'react';
import { ShieldCheck, Plus, KeyRound, Power, Trash2, Copy, MessageCircle, BookOpen, IndianRupee } from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../components/ui/Toast';
import { Button, Card, PageHeader, StatusBadge, Modal, Field, EmptyState, inputCls } from '../../components/ui';
import { formatDateTime } from '../../utils/format';

export const StaffAccountsPage: React.FC = () => {
  const { lang } = useLanguage();
  const hi = lang === 'hi';
  const toast = useToast();

  const [accounts, setAccounts] = useState<any[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', role: 'librarian', password: '' });
  const [creds, setCreds] = useState<{ name: string; email: string; phone?: string; role: string; temporaryPassword: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/staff-accounts');
      setAccounts(data.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.post('/staff-accounts', form);
      setCreds({
        name: data.data.user.name,
        email: data.data.user.email,
        phone: data.data.user.phone,
        role: data.data.user.role,
        temporaryPassword: data.data.temporaryPassword,
      });
      setCreateOpen(false);
      setForm({ name: '', email: '', phone: '', role: 'librarian', password: '' });
      toast.success(data.message);
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async (acc: any) => {
    if (!confirm(hi ? `${acc.name} का नया अस्थायी पासवर्ड बनाएँ?` : `Generate a new temporary password for ${acc.name}?`)) return;
    try {
      const { data } = await api.patch(`/staff-accounts/${acc._id}/reset-password`, {});
      setCreds({
        name: data.data.name,
        email: data.data.email,
        phone: acc.phone,
        role: data.data.role,
        temporaryPassword: data.data.temporaryPassword,
      });
      toast.success('Password reset.');
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleToggle = async (acc: any) => {
    try {
      await api.patch(`/staff-accounts/${acc._id}/toggle`);
      toast.success(acc.isActive ? 'Account deactivated.' : 'Account activated.');
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleDelete = async (acc: any) => {
    if (!confirm(hi ? `"${acc.name}" का लॉगिन खाता स्थायी रूप से हटाएँ?` : `Permanently delete login account for "${acc.name}"?`)) return;
    try {
      await api.delete(`/staff-accounts/${acc._id}`);
      toast.success('Account deleted.');
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const portalLabel = (role: string) =>
    role === 'librarian'
      ? (hi ? 'पुस्तकालय प्रबंधक (Librarian)' : 'Library Manager (Librarian)')
      : (hi ? 'शुल्क अधिकारी (Accountant)' : 'Fees Officer (Accountant)');

  return (
    <div className="space-y-5">
      <PageHeader
        title={hi ? 'विशेष स्टाफ लॉगिन (पुस्तकालय एवं शुल्क)' : 'Dedicated Staff Logins (Library & Fees)'}
        subtitle={
          hi
            ? 'केवल इन विशेष ID/Password वाले व्यक्ति ही अपने-अपने पुस्तकालय या शुल्क पोर्टल में प्रवेश कर सकते हैं।'
            : 'Strict individual access — create separate Login IDs & Passwords for your Librarian and Fees Accountant. Teachers cannot access these modules.'
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => { setForm({ name: '', email: '', phone: '', role: 'accountant', password: '' }); setCreateOpen(true); }}>
              <IndianRupee className="w-4 h-4" /> {hi ? 'शुल्क अधिकारी ID' : 'New Fees Officer'}
            </Button>
            <Button size="sm" onClick={() => { setForm({ name: '', email: '', phone: '', role: 'librarian', password: '' }); setCreateOpen(true); }}>
              <Plus className="w-4 h-4" /> {hi ? 'लाइब्रेरियन ID' : 'New Librarian'}
            </Button>
          </div>
        }
      />

      <div className="grid sm:grid-cols-2 gap-4">
        <Card className="p-4 border-l-4 border-l-orange-500 flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="text-xs space-y-1">
            <p className="font-extrabold text-navy-900 text-sm">{hi ? 'लाइब्रेरियन पोर्टल (/library-portal)' : 'Librarian Portal (/library-portal)'}</p>
            <p className="text-slate-600">{hi ? 'केवल पुस्तक कैटलॉग, जारी/वापसी, जुर्माना और विलंबित छात्र रिकॉर्ड की अनुमति।' : 'Strictly isolated to Book Catalog, Student Issue/Return, Overdue Alerts & Library History.'}</p>
          </div>
        </Card>
        <Card className="p-4 border-l-4 border-l-emerald-600 flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <IndianRupee className="w-5 h-5" />
          </div>
          <div className="text-xs space-y-1">
            <p className="font-extrabold text-navy-900 text-sm">{hi ? 'शुल्क एवं लेखा पोर्टल (/fees-portal)' : 'Fees & Accounts Portal (/fees-portal)'}</p>
            <p className="text-slate-600">{hi ? 'केवल कक्षा शुल्क संरचना, किस्त संग्रह, बकाया रिमाइंडर और रसीद PDF की अनुमति।' : 'Strictly isolated to Class Fee Plans, Installment Collection, Dues Alerts & Receipt PDFs.'}</p>
          </div>
        </Card>
      </div>

      <Card className="overflow-hidden">
        {accounts.length === 0 ? (
          <EmptyState
            title={hi ? 'अभी कोई विशेष स्टाफ लॉगिन नहीं बना है' : 'No dedicated Librarian or Fees Officer accounts yet'}
            description={hi ? 'ऊपर दिए गए बटन से अलग-अलग ID और Password बनाएँ।' : 'Use the buttons above to create strictly isolated Librarian and Accountant logins.'}
          />
        ) : (
          <div className="ss-table-wrap">
            <table className="ss-table">
              <thead>
                <tr>
                  <th>{hi ? 'नाम / संपर्क' : 'Staff Name / Contact'}</th>
                  <th>{hi ? 'लॉगिन ID (Email)' : 'Login ID (Email)'}</th>
                  <th>{hi ? 'भूमिका / पोर्टल' : 'Assigned Portal'}</th>
                  <th>{hi ? 'स्थिति' : 'Status'}</th>
                  <th>{hi ? 'अंतिम लॉगिन' : 'Last Login'}</th>
                  <th>{hi ? 'कार्य' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((a) => (
                  <tr key={a._id}>
                    <td className="text-xs">
                      <p className="font-bold text-navy-900">{a.name}</p>
                      <p className="text-[11px] text-slate-500">{a.phone || '-'}</p>
                    </td>
                    <td className="font-mono text-xs font-semibold text-navy-900">{a.email}</td>
                    <td className="text-xs">
                      <span className={`px-2.5 py-1 rounded-full font-bold text-[10px] ${
                        a.role === 'librarian' ? 'bg-orange-100 text-orange-800' : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        {portalLabel(a.role)}
                      </span>
                    </td>
                    <td><StatusBadge status={a.isActive ? 'Active' : 'Inactive'} /></td>
                    <td className="text-[11px] text-slate-500">{a.lastLoginAt ? formatDateTime(a.lastLoginAt) : 'Never'}</td>
                    <td>
                      <div className="flex flex-wrap gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => handleReset(a)} title="Reset Password">
                          <KeyRound className="w-3.5 h-3.5" /> Reset
                        </Button>
                        <Button size="sm" variant={a.isActive ? 'danger' : 'success'} onClick={() => handleToggle(a)} title={a.isActive ? 'Deactivate' : 'Activate'}>
                          <Power className="w-3.5 h-3.5" />
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => handleDelete(a)} title="Delete">
                          <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Create Staff Account Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title={hi ? 'नया विशेष स्टाफ लॉगिन बनाएँ' : 'Create Dedicated Staff Account'} maxWidthClass="max-w-md">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <Field label={hi ? 'पोर्टल / भूमिका चुनें' : 'Assigned Portal / Role'} required>
            <select className={inputCls} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="librarian">{hi ? 'लाइब्रेरियन (केवल पुस्तकालय प्रबंधन)' : 'Librarian (Library Management ONLY)'}</option>
              <option value="accountant">{hi ? 'शुल्क अधिकारी (केवल शुल्क व किस्त)' : 'Accountant (Fees & Installments ONLY)'}</option>
            </select>
          </Field>
          <Field label={hi ? 'पूरा नाम' : 'Full Name'} required><input className={inputCls} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label={hi ? 'लॉगिन Email (ID)' : 'Login Email (ID)'} required><input type="email" className={inputCls} required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="e.g. library@school.edu or fees@school.edu" /></Field>
          <Field label={hi ? 'मोबाइल नंबर' : 'Phone Number'}><input className={inputCls} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
          <Field label={hi ? 'प्रारंभिक पासवर्ड (वैकल्पिक)' : 'Initial Password (optional)'} hint={hi ? 'खाली छोड़ने पर ऑटो-जनरेट होगा' : 'Leave blank to auto-generate a strong temp password'}>
            <input type="text" minLength={8} className={inputCls} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Auto-generate if blank" />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" size="sm" disabled={saving}>
              <ShieldCheck className="w-3.5 h-3.5" /> {saving ? 'Creating...' : 'Create Login'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* One-Time Credentials Modal */}
      <Modal open={Boolean(creds)} onClose={() => setCreds(null)} title={hi ? 'लॉगिन क्रेडेंशियल तैयार!' : 'Dedicated Login Credentials Ready!'} maxWidthClass="max-w-md">
        {creds && (
          <div className="space-y-4">
            <div className="rounded-xl bg-orange-50 border border-orange-200 p-4 space-y-2 text-xs">
              <p className="font-bold text-orange-800">{portalLabel(creds.role)} — {creds.name}</p>
              <p><strong>Portal URL:</strong> <span className="font-mono">{window.location.origin}/login?portal={creds.role === 'librarian' ? 'library' : 'fees'}</span></p>
              <p><strong>Login ID:</strong> <span className="font-mono font-bold text-navy-900">{creds.email}</span></p>
              <p><strong>Temp Password:</strong> <span className="font-mono font-bold text-orange-700 text-sm">{creds.temporaryPassword}</span></p>
              <p className="text-[11px] text-slate-600 pt-1">Staff must change this password once on first login.</p>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              {creds.phone && (
                <button
                  type="button"
                  onClick={() => {
                    const ph = String(creds.phone).replace(/\D/g, '').replace(/^(\d{10})$/, '91$1');
                    const msg = `ShikshaSetu ${portalLabel(creds.role)} Login\nURL: ${window.location.origin}/login?portal=${creds.role === 'librarian' ? 'library' : 'fees'}\nLogin ID: ${creds.email}\nTemp Password: ${creds.temporaryPassword}\n(Change password on first login)`;
                    window.open(`https://wa.me/${ph}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                </button>
              )}
              <Button size="sm" variant="outline" onClick={() => {
                navigator.clipboard?.writeText(`Role: ${portalLabel(creds.role)}\nLogin ID: ${creds.email}\nTemp Password: ${creds.temporaryPassword}`);
                toast.success('Copied!');
              }}>
                <Copy className="w-3.5 h-3.5" /> Copy
              </Button>
              <Button size="sm" onClick={() => setCreds(null)}>Done</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
