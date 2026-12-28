import React, { useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { useAuth, getRoleHome } from '../../context/AuthContext';
import { useCms, resolveMediaUrl } from '../../context/CmsContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { getApiError } from '../../services/api';
import { useToast } from '../../components/ui/Toast';
import { Button, Card, Field, inputCls } from '../../components/ui';
import { ShieldCheck, UserPlus, LogIn } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { login, registerParent } = useAuth();
  const { data: cms } = useCms();
  const { tr, lang } = useLanguage();
  const bannerImg = resolveMediaUrl(cms?.heroBanners?.[0]?.imageUrl);
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const portal = searchParams.get('portal') || '';
  const portalMeta: Record<string, { en: string; hi: string; color: string }> = {
    library: { en: 'Library Manager Login (Restricted)', hi: 'पुस्तकालय प्रबंधक लॉगिन (केवल अधिकृत ID)', color: 'bg-orange-500/25 border-orange-300/60' },
    fees: { en: 'Fees & Accounts Officer Login (Restricted)', hi: 'शुल्क एवं लेखा अधिकारी लॉगिन (केवल अधिकृत ID)', color: 'bg-emerald-500/25 border-emerald-300/60' },
    teacher: { en: 'Faculty / Teacher Login', hi: 'शिक्षक पोर्टल लॉगिन', color: 'bg-sky-500/25 border-sky-300/60' },
    student: { en: 'Student / Parent Login', hi: 'विद्यार्थी / अभिभावक लॉगिन', color: 'bg-white/20 border-white/40' },
  };
  const activePortal = portalMeta[portal] || null;

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [reg, setReg] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    relationship: 'Father',
    address: '',
    consentAccepted: true,
  });
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await login(email, password);
      toast.success(`Welcome back, ${user.name}!`);
      navigate(getRoleHome(user.role));
    } catch (err) {
      toast.error(getApiError(err, 'Invalid credentials'));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await registerParent(reg);
      toast.success('Parent account registered successfully!');
      navigate(getRoleHome(user.role));
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch dock-safe">
      <div className="lg:col-span-5 bg-orange-600 text-white rounded-3xl overflow-hidden flex flex-col justify-between p-7 sm:p-8 relative shadow-lg">
        {bannerImg && <img src={bannerImg} alt="" className="absolute inset-0 w-full h-full object-cover opacity-15" />}
        <div className="relative space-y-5">
          <div className="flex items-center gap-3">
            <img
              src="/images/school-logo.png"
              alt="ShikshaSetu School Logo"
              className="w-12 h-12 rounded-full object-contain bg-white p-0.5 shrink-0 shadow"
            />
            <div>
              <h1 className="text-2xl font-extrabold text-white leading-tight">{lang === 'hi' ? tr('brand') : (cms?.school?.name?.split(' ').slice(0, 2).join(' ') || tr('brand'))}</h1>
              <p className="text-[11px] uppercase tracking-wider text-orange-100 font-bold">{tr('auth.protectedTitle')}</p>
            </div>
          </div>
          <p className="text-sm text-orange-50 leading-relaxed">
            {tr('auth.heroDesc')}
          </p>
          {activePortal && (
            <div className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold text-white ${activePortal.color}`}>
              <ShieldCheck className="w-4 h-4 shrink-0" />
              {lang === 'hi' ? activePortal.hi : activePortal.en}
            </div>
          )}
        </div>

        <div className="relative mt-8 bg-white/15 backdrop-blur-sm border border-white/25 rounded-2xl p-4 space-y-2 text-xs text-orange-50">
          <div className="flex items-center gap-2 font-bold text-white uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4" /> {tr('auth.protectedTitle')}
          </div>
          <p className="leading-relaxed">
            {tr('auth.protectedDesc')}
          </p>
        </div>
      </div>

      <Card className="lg:col-span-7 p-6 sm:p-9 flex flex-col justify-center">
        <div className="flex border-b border-slate-200 mb-6">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`flex-1 pb-3 text-sm font-bold border-b-2 transition cursor-pointer flex items-center justify-center gap-2 ${
              mode === 'login' ? 'border-navy-900 text-navy-900' : 'border-transparent text-slate-500'
            }`}
          >
            <LogIn className="w-4 h-4" /> {tr('login')}
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`flex-1 pb-3 text-sm font-bold border-b-2 transition cursor-pointer flex items-center justify-center gap-2 ${
              mode === 'register' ? 'border-navy-900 text-navy-900' : 'border-transparent text-slate-500'
            }`}
          >
            <UserPlus className="w-4 h-4" /> {tr('auth.registerParent')}
          </button>
        </div>

        {mode === 'login' ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <Field label={tr('auth.emailAddress')} htmlFor="l-email" required>
              <input id="l-email" type="email" autoComplete="email" className={inputCls} required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@shikshasetu.edu" />
            </Field>
            <Field label={tr('auth.password')} htmlFor="l-pass" required>
              <input id="l-pass" type="password" autoComplete="current-password" className={inputCls} required value={password} onChange={(e) => setPassword(e.target.value)} placeholder={lang === 'hi' ? 'पासवर्ड दर्ज करें' : 'Enter password'} />
            </Field>
            <div className="flex justify-end">
              <Link to="/forgot-password" className="text-xs font-bold text-orange-600 hover:underline">
                {tr('auth.forgotPassword')}
              </Link>
            </div>
            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              {loading ? tr('loading') : tr('auth.signInBtn')}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label={tr('auth.fullName')} htmlFor="r-name" required>
                <input id="r-name" className={inputCls} required value={reg.name} onChange={(e) => setReg({ ...reg, name: e.target.value })} />
              </Field>
              <Field label={lang === 'hi' ? 'विद्यार्थी से संबंध' : 'Relationship'} htmlFor="r-rel">
                <select id="r-rel" className={inputCls} value={reg.relationship} onChange={(e) => setReg({ ...reg, relationship: e.target.value })}>
                  <option value="Father">{lang === 'hi' ? 'पिता' : 'Father'}</option>
                  <option value="Mother">{lang === 'hi' ? 'माता' : 'Mother'}</option>
                  <option value="Guardian">{lang === 'hi' ? 'अभिभावक' : 'Guardian'}</option>
                </select>
              </Field>
              <Field label={tr('auth.emailAddress')} htmlFor="r-email" required>
                <input id="r-email" type="email" autoComplete="email" className={inputCls} required value={reg.email} onChange={(e) => setReg({ ...reg, email: e.target.value })} />
              </Field>
              <Field label={tr('auth.mobileNumber')} htmlFor="r-phone" required>
                <input id="r-phone" type="tel" autoComplete="tel" className={inputCls} required value={reg.phone} onChange={(e) => setReg({ ...reg, phone: e.target.value })} />
              </Field>
            </div>
            <Field label={tr('auth.newPassword')} htmlFor="r-pass" required>
              <input id="r-pass" type="password" autoComplete="new-password" minLength={8} className={inputCls} required value={reg.password} onChange={(e) => setReg({ ...reg, password: e.target.value })} />
            </Field>
            <Field label={tr('address')} htmlFor="r-addr">
              <input id="r-addr" className={inputCls} value={reg.address} onChange={(e) => setReg({ ...reg, address: e.target.value })} />
            </Field>
            <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
              <input type="checkbox" checked={reg.consentAccepted} onChange={(e) => setReg({ ...reg, consentAccepted: e.target.checked })} className="mt-0.5" required />
              <span>{lang === 'hi' ? 'मैं ऑनलाइन प्रवेश एवं विद्यार्थी प्रगति ट्रैकिंग हेतु जानकारी के सुरक्षित उपयोग की सहमति देता/देती हूँ।' : 'I consent to parental data processing and privacy policies for online admission and student progress tracking.'}</span>
            </label>
            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              {loading ? tr('loading') : tr('auth.createAccount')}
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
};
