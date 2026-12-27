import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Image,
  Layout,
  UserCircle,
  Users,
  Building2,
  Award,
  Bell,
  ExternalLink,
  Save,
  Plus,
  Trash2,
} from 'lucide-react';
import { api, getApiError } from '../../../services/api';
import { useCms } from '../../../context/CmsContext';
import { useToast } from '../../../components/ui/Toast';
import { Button, Card, PageHeader, StatCard, Field, inputCls } from '../../../components/ui';
import { MediaUploader } from './MediaUploader';

export const CmsOverviewPage: React.FC = () => {
  const [stats, setStats] = useState<any>({});
  useEffect(() => {
    api.get('/cms/overview').then((r) => setStats(r.data.data || {}));
  }, []);

  const links = [
    { label: 'General Settings', to: '/admin/cms/settings', desc: 'School name, logo, favicon & registration info' },
    { label: 'Homepage Editor', to: '/admin/cms/homepage', desc: 'Who We Are, Mission, Campus Banner & stats' },
    { label: 'Hero Banners', to: '/admin/cms/banners', desc: 'Manage homepage slider banners & CTAs' },
    { label: 'Principal Profile', to: '/admin/cms/principal', desc: 'Photo, name, bio, welcome message & signature' },
    { label: 'Faculty Management', to: '/admin/cms/faculty', desc: 'Add/edit teacher photos, bios & display order' },
    { label: 'About School Editor', to: '/admin/cms/about', desc: 'History, vision, mission & objectives' },
    { label: 'Facilities Management', to: '/admin/cms/facilities', desc: 'Smart classrooms, labs, library & sports' },
    { label: 'Photo Gallery', to: '/admin/cms/gallery', desc: 'Categorized campus images & captions' },
    { label: 'Achievements', to: '/admin/cms/achievements', desc: 'Awards, board milestones & badges' },
    { label: 'Contact Settings', to: '/admin/cms/contact', desc: 'Address, phone, WhatsApp, map embed & hours' },
    { label: 'Navigation Menu', to: '/admin/cms/navigation', desc: 'Customize header links & menu order' },
    { label: 'Footer Management', to: '/admin/cms/footer', desc: 'Footer columns, links, social URLs & disclaimer' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Website Management (CMS)"
        subtitle="Manage every text block, image, faculty profile, banner, and menu on your live public school website — no coding required"
        actions={
          <Link to="/" target="_blank">
            <Button variant="outline" size="sm"><ExternalLink className="w-4 h-4" /> Preview Live Site</Button>
          </Link>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Hero Banners" value={stats.banners ?? 0} icon={<Layout className="w-5 h-5" />} accent="orange" />
        <StatCard label="Faculty Profiles" value={stats.faculty ?? 0} icon={<Users className="w-5 h-5" />} accent="navy" />
        <StatCard label="Facilities" value={stats.facilities ?? 0} icon={<Building2 className="w-5 h-5" />} accent="emerald" />
        <StatCard label="Gallery Photos" value={stats.gallery ?? 0} icon={<Image className="w-5 h-5" />} accent="amber" />
        <StatCard label="Achievements" value={stats.achievements ?? 0} icon={<Award className="w-5 h-5" />} accent="orange" />
        <StatCard label="Notices" value={stats.notices ?? 0} icon={<Bell className="w-5 h-5" />} accent="blue" />
        <StatCard label="Uploaded Media" value={stats.media ?? 0} icon={<UserCircle className="w-5 h-5" />} accent="navy" />
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {links.map((l) => (
          <Link key={l.to} to={l.to}>
            <Card className="p-5 h-full hover:border-orange-400 hover:shadow-md transition">
              <h2 className="font-bold text-navy-900 text-sm">{l.label}</h2>
              <p className="text-xs text-slate-600 mt-1">{l.desc}</p>
              <span className="inline-block text-xs font-bold text-orange-600 mt-3">Manage →</span>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
};

export const CmsGeneralSettingsPage: React.FC = () => {
  const toast = useToast();
  const { refreshCms } = useCms();
  const [school, setSchool] = useState<any>(null);
  const [hp, setHp] = useState<any>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([api.get('/school/settings'), api.get('/cms/homepage')]).then(([s, h]) => {
      setSchool(s.data.data || {});
      setHp(h.data.data || {});
    });
  }, []);

  if (!school) return <p className="text-sm text-slate-500">Loading...</p>;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await Promise.all([
        api.put('/school/settings', school),
        api.put('/cms/homepage', hp),
      ]);
      await refreshCms();
      toast.success('General school website settings saved & published!');
    } catch (err) { toast.error(getApiError(err)); }
    finally { setSaving(false); }
  };

  return (
    <form onSubmit={save} className="space-y-5 max-w-4xl">
      <PageHeader title="General Website Settings" subtitle="Update school name, logo, favicon, establishment year & top-bar text" actions={<Button type="submit" disabled={saving}><Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save & Publish'}</Button>} />
      <Card className="p-6 space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="School Name" required><input className={inputCls} required value={school.name || ''} onChange={(e) => setSchool({ ...school, name: e.target.value })} /></Field>
          <Field label="School Code"><input className={inputCls} value={school.code || ''} onChange={(e) => setSchool({ ...school, code: e.target.value })} /></Field>
          <Field label="Establishment Year"><input type="number" className={inputCls} value={school.establishedYear || ''} onChange={(e) => setSchool({ ...school, establishedYear: Number(e.target.value) })} /></Field>
          <Field label="Registration / Affiliation Details"><input className={inputCls} value={hp.registrationDetails || ''} onChange={(e) => setHp({ ...hp, registrationDetails: e.target.value })} /></Field>
          <Field label="Top Bar Tagline"><input className={inputCls} value={hp.topBarTagline || ''} onChange={(e) => setHp({ ...hp, topBarTagline: e.target.value })} /></Field>
          <Field label="Top Bar Sub-tagline"><input className={inputCls} value={hp.topBarSubTagline || ''} onChange={(e) => setHp({ ...hp, topBarSubTagline: e.target.value })} /></Field>
        </div>
        <Field label="School Tagline"><input className={inputCls} value={school.tagline || ''} onChange={(e) => setSchool({ ...school, tagline: e.target.value })} /></Field>
        <div className="grid sm:grid-cols-2 gap-4 pt-2">
          <MediaUploader label="School Logo" category="logo" value={hp.logoUrl || ''} onChange={(url, id) => setHp({ ...hp, logoUrl: url, logoMediaId: id || null })} />
          <MediaUploader label="Browser Favicon" category="favicon" value={hp.faviconUrl || ''} onChange={(url, id) => setHp({ ...hp, faviconUrl: url, faviconMediaId: id || null })} />
        </div>
      </Card>
    </form>
  );
};

export const CmsPrincipalPage: React.FC = () => {
  const toast = useToast();
  const { refreshCms } = useCms();
  const [form, setForm] = useState<any>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/cms/principal').then((r) => setForm(r.data.data || {}));
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/cms/principal', form);
      await refreshCms();
      toast.success('Principal profile updated everywhere on the public website!');
    } catch (err) { toast.error(getApiError(err)); }
    finally { setSaving(false); }
  };

  return (
    <form onSubmit={save} className="space-y-5 max-w-4xl">
      <PageHeader title="Principal / Headmaster Profile" subtitle="Changes update automatically across Homepage, Hero card, and Principal Message page" actions={<Button type="submit" disabled={saving}><Save className="w-4 h-4" /> Save & Publish</Button>} />
      <Card className="p-6 space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <MediaUploader label="Principal Photograph" category="principal" value={form.photoUrl || ''} onChange={(url, id) => setForm({ ...form, photoUrl: url, photoMediaId: id || null })} />
          <MediaUploader label="Authorized Signature (Optional)" category="principal" value={form.signatureUrl || ''} onChange={(url, id) => setForm({ ...form, signatureUrl: url, signatureMediaId: id || null })} />
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Full Name" required><input className={inputCls} required value={form.fullName || ''} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></Field>
          <Field label="Designation" required><input className={inputCls} required value={form.designation || ''} onChange={(e) => setForm({ ...form, designation: e.target.value })} /></Field>
          <Field label="Qualification"><input className={inputCls} value={form.qualification || ''} onChange={(e) => setForm({ ...form, qualification: e.target.value })} /></Field>
          <Field label="Hero Eyebrow Label"><input className={inputCls} value={form.eyebrow || ''} onChange={(e) => setForm({ ...form, eyebrow: e.target.value })} /></Field>
        </div>
        <Field label="Short Biography"><textarea rows={2} className={inputCls} value={form.shortBio || ''} onChange={(e) => setForm({ ...form, shortBio: e.target.value })} /></Field>
        <Field label="Welcome Message"><textarea rows={5} className={inputCls} value={form.welcomeMessage || ''} onChange={(e) => setForm({ ...form, welcomeMessage: e.target.value })} /></Field>
      </Card>
    </form>
  );
};

export const CmsHomepageEditorPage: React.FC = () => {
  const toast = useToast();
  const { refreshCms } = useCms();
  const [form, setForm] = useState<any>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/cms/homepage').then((r) => setForm(r.data.data || {}));
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/cms/homepage', form);
      await refreshCms();
      toast.success('Homepage sections saved & live!');
    } catch (err) { toast.error(getApiError(err)); }
    finally { setSaving(false); }
  };

  return (
    <form onSubmit={save} className="space-y-5 max-w-4xl">
      <PageHeader title="Homepage Content Editor" subtitle="Edit Who We Are, Mission callout, Campus Banner, and Impact stats" actions={<Button type="submit" disabled={saving}><Save className="w-4 h-4" /> Save & Publish</Button>} />
      <Card className="p-6 space-y-4">
        <h2 className="font-bold text-navy-900">1. Who We Are Section</h2>
        <Field label="Heading"><input className={inputCls} value={form.whoWeAreHeading || ''} onChange={(e) => setForm({ ...form, whoWeAreHeading: e.target.value })} /></Field>
        <Field label="Description"><textarea rows={3} className={inputCls} value={form.whoWeAreText || ''} onChange={(e) => setForm({ ...form, whoWeAreText: e.target.value })} /></Field>
        <MediaUploader label="Background Image" category="hero" value={form.whoWeAreImageUrl || ''} onChange={(url, id) => setForm({ ...form, whoWeAreImageUrl: url, whoWeAreImageMediaId: id || null })} />
      </Card>
      <Card className="p-6 space-y-4">
        <h2 className="font-bold text-navy-900">2. Why We Educate / Mission Split</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Badge Label"><input className={inputCls} value={form.missionBadge || ''} onChange={(e) => setForm({ ...form, missionBadge: e.target.value })} /></Field>
          <Field label="Orange Quote Highlight"><input className={inputCls} value={form.missionQuoteOrange || ''} onChange={(e) => setForm({ ...form, missionQuoteOrange: e.target.value })} /></Field>
          <Field label="Section Heading (Navy)"><input className={inputCls} value={form.missionHeading || ''} onChange={(e) => setForm({ ...form, missionHeading: e.target.value })} /></Field>
          <Field label="Section Heading (Orange)"><input className={inputCls} value={form.missionHeadingOrange || ''} onChange={(e) => setForm({ ...form, missionHeadingOrange: e.target.value })} /></Field>
        </div>
        <Field label="Mission Description"><textarea rows={3} className={inputCls} value={form.missionText || ''} onChange={(e) => setForm({ ...form, missionText: e.target.value })} /></Field>
      </Card>
      <Card className="p-6 space-y-4">
        <h2 className="font-bold text-navy-900">3. Campus &amp; Facilities Banner</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Banner Title (Navy)"><input className={inputCls} value={form.campusBannerTitle || ''} onChange={(e) => setForm({ ...form, campusBannerTitle: e.target.value })} /></Field>
          <Field label="Banner Highlight (Orange)"><input className={inputCls} value={form.campusBannerHighlight || ''} onChange={(e) => setForm({ ...form, campusBannerHighlight: e.target.value })} /></Field>
        </div>
        <MediaUploader label="Banner Image" category="facility" value={form.campusBannerImageUrl || ''} onChange={(url, id) => setForm({ ...form, campusBannerImageUrl: url, campusBannerImageMediaId: id || null })} />
      </Card>
      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-navy-900">4. Impact Stats</h2>
          <Button size="sm" variant="outline" onClick={() => setForm({ ...form, impactStats: [...(form.impactStats || []), { value: '100%', label: 'New Metric', tone: 'orange' }] })}><Plus className="w-3.5 h-3.5" /> Add Stat</Button>
        </div>
        {(form.impactStats || []).map((st: any, idx: number) => (
          <div key={idx} className="grid grid-cols-12 gap-2 items-center">
            <input className={`${inputCls} col-span-3`} value={st.value} onChange={(e) => { const a = [...form.impactStats]; a[idx] = { ...st, value: e.target.value }; setForm({ ...form, impactStats: a }); }} placeholder="96.4%" />
            <input className={`${inputCls} col-span-5`} value={st.label} onChange={(e) => { const a = [...form.impactStats]; a[idx] = { ...st, label: e.target.value }; setForm({ ...form, impactStats: a }); }} placeholder="Label" />
            <select className={`${inputCls} col-span-3`} value={st.tone} onChange={(e) => { const a = [...form.impactStats]; a[idx] = { ...st, tone: e.target.value }; setForm({ ...form, impactStats: a }); }}>
              <option value="orange">Orange</option><option value="blue">Blue</option><option value="emerald">Green</option><option value="rose">Rose</option>
            </select>
            <Button size="sm" variant="ghost" className="col-span-1" onClick={() => setForm({ ...form, impactStats: form.impactStats.filter((_: any, i: number) => i !== idx) })}><Trash2 className="w-4 h-4 text-red-500" /></Button>
          </div>
        ))}
      </Card>
    </form>
  );
};

export const CmsAboutEditorPage: React.FC = () => {
  const toast = useToast();
  const { refreshCms } = useCms();
  const [form, setForm] = useState<any>({});
  useEffect(() => { api.get('/cms/homepage').then((r) => setForm(r.data.data || {})); }, []);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await api.put('/cms/homepage', form); await refreshCms(); toast.success('About page updated!'); }
    catch (err) { toast.error(getApiError(err)); }
  };
  return (
    <form onSubmit={save} className="space-y-5 max-w-4xl">
      <PageHeader title="About School Editor" subtitle="Edit school history, vision, mission, objectives, infrastructure & academics" actions={<Button type="submit"><Save className="w-4 h-4" /> Save Changes</Button>} />
      <Card className="p-6 space-y-4">
        <Field label="School History"><textarea rows={3} className={inputCls} value={form.aboutHistory || ''} onChange={(e) => setForm({ ...form, aboutHistory: e.target.value })} /></Field>
        <Field label="Vision Statement"><textarea rows={2} className={inputCls} value={form.aboutVision || ''} onChange={(e) => setForm({ ...form, aboutVision: e.target.value })} /></Field>
        <Field label="Mission Statement"><textarea rows={2} className={inputCls} value={form.aboutMission || ''} onChange={(e) => setForm({ ...form, aboutMission: e.target.value })} /></Field>
        <Field label="School Objectives"><textarea rows={3} className={inputCls} value={form.aboutObjectives || ''} onChange={(e) => setForm({ ...form, aboutObjectives: e.target.value })} /></Field>
        <Field label="Infrastructure Details"><textarea rows={3} className={inputCls} value={form.aboutInfrastructure || ''} onChange={(e) => setForm({ ...form, aboutInfrastructure: e.target.value })} /></Field>
        <Field label="Academic Information"><textarea rows={3} className={inputCls} value={form.aboutAcademics || ''} onChange={(e) => setForm({ ...form, aboutAcademics: e.target.value })} /></Field>
      </Card>
    </form>
  );
};

export const CmsContactSettingsPage: React.FC = () => {
  const toast = useToast();
  const { refreshCms } = useCms();
  const [form, setForm] = useState<any>({});
  useEffect(() => { api.get('/cms/contact').then((r) => setForm(r.data.data || {})); }, []);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await api.put('/cms/contact', form); await refreshCms(); toast.success('Contact settings updated!'); }
    catch (err) { toast.error(getApiError(err)); }
  };
  return (
    <form onSubmit={save} className="space-y-5 max-w-3xl">
      <PageHeader title="Contact Page Settings" subtitle="Manage phone, WhatsApp, email, timings, address & map embed URL" actions={<Button type="submit"><Save className="w-4 h-4" /> Save Changes</Button>} />
      <Card className="p-6 space-y-4">
        <Field label="Address"><input className={inputCls} value={form.address || ''} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Official Phone"><input className={inputCls} value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
          <Field label="WhatsApp Number"><input className={inputCls} value={form.whatsapp || ''} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} /></Field>
          <Field label="Official Email"><input type="email" className={inputCls} value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <Field label="Opening Hours"><input className={inputCls} value={form.openingHours || ''} onChange={(e) => setForm({ ...form, openingHours: e.target.value })} /></Field>
        </div>
        <Field label="Google Maps Embed URL (optional)"><input className={inputCls} value={form.mapEmbedUrl || ''} onChange={(e) => setForm({ ...form, mapEmbedUrl: e.target.value })} placeholder="https://www.google.com/maps/embed?..." /></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.contactFormEnabled !== false} onChange={(e) => setForm({ ...form, contactFormEnabled: e.target.checked })} /> Enable Public Contact Inquiry Form</label>
      </Card>
    </form>
  );
};

export const CmsFooterSettingsPage: React.FC = () => {
  const toast = useToast();
  const { refreshCms } = useCms();
  const [form, setForm] = useState<any>({ columns: [], socialLinks: {} });
  useEffect(() => { api.get('/cms/footer').then((r) => setForm(r.data.data || { columns: [], socialLinks: {} })); }, []);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await api.put('/cms/footer', form); await refreshCms(); toast.success('Footer updated & live!'); }
    catch (err) { toast.error(getApiError(err)); }
  };
  return (
    <form onSubmit={save} className="space-y-5 max-w-4xl">
      <PageHeader title="Footer Management" subtitle="Customize footer description, copyright, disclaimer & social links" actions={<Button type="submit"><Save className="w-4 h-4" /> Save Changes</Button>} />
      <Card className="p-6 space-y-4">
        <Field label="Footer Description"><textarea rows={2} className={inputCls} value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
        <Field label="Copyright Text"><input className={inputCls} value={form.copyrightText || ''} onChange={(e) => setForm({ ...form, copyrightText: e.target.value })} /></Field>
        <Field label="Disclaimer Text"><input className={inputCls} value={form.disclaimerText || ''} onChange={(e) => setForm({ ...form, disclaimerText: e.target.value })} /></Field>
        <div className="grid sm:grid-cols-2 gap-4 pt-2">
          {['facebook', 'instagram', 'youtube', 'linkedin'].map((soc) => (
            <Field key={soc} label={`${soc[0].toUpperCase() + soc.slice(1)} URL`}>
              <input className={inputCls} value={form.socialLinks?.[soc] || ''} onChange={(e) => setForm({ ...form, socialLinks: { ...(form.socialLinks || {}), [soc]: e.target.value } })} />
            </Field>
          ))}
        </div>
      </Card>
    </form>
  );
};
