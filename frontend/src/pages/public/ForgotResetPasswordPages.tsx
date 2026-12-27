import React, { useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { api, getApiError } from '../../services/api';
import { useToast } from '../../components/ui/Toast';
import { useLanguage } from '../../i18n/LanguageContext';
import { Button, Card, Field, inputCls } from '../../components/ui';
import { KeyRound, CheckCircle2, ArrowLeft } from 'lucide-react';

export const ForgotPasswordPage: React.FC = () => {
  const { tr, lang } = useLanguage();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [sentInfo, setSentInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      setSentInfo(data.message + (data.data?.devSetupNotice ? ` (${data.data.devSetupNotice})` : ''));
      toast.success('Reset request processed.');
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <Card className="p-7 space-y-5 border-t-4 border-t-orange-500">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-orange-50 text-orange-600 flex items-center justify-center"><KeyRound className="w-5 h-5" /></div>
          <div>
            <h1 className="text-xl font-extrabold text-navy-900">{tr('auth.forgotPassword')}</h1>
            <p className="text-xs text-slate-500">{lang === 'hi' ? 'अपना पंजीकृत ईमेल पता लिखें' : 'Enter your registered school email'}</p>
          </div>
        </div>
        {sentInfo ? (
          <div className="p-4 rounded-xl bg-orange-50 border border-orange-200 text-xs text-slate-800 space-y-2">
            <p className="flex items-center gap-1.5 font-bold text-orange-700"><CheckCircle2 className="w-4 h-4" /> {lang === 'hi' ? 'अनुरोध दर्ज हो गया' : 'Request Recorded'}</p>
            <p>{sentInfo}</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label={tr('auth.emailAddress')} required>
              <input type="email" className={inputCls} required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@shikshasetu.edu" />
            </Field>
            <Button type="submit" className="w-full" disabled={loading}>{loading ? tr('loading') : tr('auth.sendResetLink')}</Button>
          </form>
        )}
        <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 hover:underline"><ArrowLeft className="w-3.5 h-3.5" /> {tr('back')}</Link>
      </Card>
    </div>
  );
};

export const ResetPasswordPage: React.FC = () => {
  const { tr } = useLanguage();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) { toast.error('Passwords do not match.'); return; }
    setLoading(true);
    try {
      await api.post('/auth/reset-password', {
        email: params.get('email'),
        token: params.get('token'),
        newPassword: password,
      });
      toast.success('Password reset successful! Please sign in.');
      navigate('/login');
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <Card className="p-7 space-y-5 border-t-4 border-t-orange-500">
        <h1 className="text-xl font-extrabold text-navy-900">{tr('auth.resetPassword')}</h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label={tr('auth.newPassword')} required><input type="password" minLength={8} className={inputCls} required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          <Field label={tr('auth.confirmPassword')} required><input type="password" minLength={8} className={inputCls} required value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
          <Button type="submit" className="w-full" disabled={loading}>{loading ? tr('loading') : tr('auth.resetPassword')}</Button>
        </form>
      </Card>
    </div>
  );
};
