import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom';
import {
  GraduationCap,
  Menu,
  X,
  Bell,
  LogOut,
  Globe,
  ExternalLink,
  CheckCheck,
  ChevronDown,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../ui/Toast';
import { api, getApiError } from '../../services/api';
import { formatDateTime } from '../../utils/format';
import { Button, Field, inputCls } from '../ui';

export interface NavItem {
  to?: string;
  label: string;
  icon: React.ReactNode;
  end?: boolean;
  children?: { to: string; label: string }[];
}

export const DashboardLayout: React.FC<{
  title: string;
  roleLabel: string;
  navItems: NavItem[];
}> = ({ title, roleLabel, navItems }) => {
  const { user, logout, refreshUser } = useAuth();
  const { lang, toggleLang, tr } = useLanguage();
  const toast = useToast();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({ 'Website Management': true });
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwBusy, setPwBusy] = useState(false);

  const handleForcedPasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwForm.newPassword.length < 8) { toast.error('Password must be at least 8 characters.'); return; }
    if (pwForm.newPassword !== pwForm.confirmPassword) { toast.error('Passwords do not match.'); return; }
    setPwBusy(true);
    try {
      await api.post('/auth/change-password', { currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword });
      await refreshUser();
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success('Password updated! Welcome to your dashboard.');
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setPwBusy(false);
    }
  };

  const loadNotifications = async () => {
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data.data.items || []);
      setUnreadCount(data.data.unreadCount || 0);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadNotifications();
    const timer = setInterval(loadNotifications, 45000);
    return () => clearInterval(timer);
  }, []);

  const handleMarkAllRead = async () => {
    await api.patch('/notifications/read-all');
    loadNotifications();
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC]">
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-navy-950/50 backdrop-blur-[1px] z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* White & Orange Institutional Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-[264px] bg-white text-slate-800 flex flex-col shrink-0 transition-transform duration-200 border-r border-slate-200 ${
          sidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="orange-accent-bar shrink-0" />
        <div className="px-4 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <img
              src="/images/school-logo.png"
              alt="ShikshaSetu Logo"
              className="w-9 h-9 rounded-full object-contain bg-white shrink-0 shadow-xs"
            />
            <div className="min-w-0 leading-tight">
              <p className="font-extrabold text-sm truncate text-navy-900">{tr('brand')}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-orange-600 truncate">{tr(`roles.${roleLabel}`, roleLabel)}</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="lg:hidden p-1.5 rounded-lg hover:bg-orange-50 text-slate-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav aria-label="Dashboard navigation" className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
          {navItems.map((item) => {
            if (item.children?.length) {
              const isOpen = openGroups[item.label] ?? false;
              return (
                <div key={item.label} className="pt-1">
                  <button
                    type="button"
                    onClick={() => setOpenGroups((g) => ({ ...g, [item.label]: !isOpen }))}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[13px] font-bold text-navy-900 bg-orange-50/70 hover:bg-orange-100/70 transition cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="text-orange-600 shrink-0">{item.icon}</span>
                      <span className="truncate">{tr(`nav.${item.label}`, item.label)}</span>
                    </span>
                    <ChevronDown className={`w-4 h-4 text-orange-600 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isOpen && (
                    <div className="mt-1 ml-3 pl-3 border-l-2 border-orange-200 space-y-0.5">
                      {item.children.map((ch) => (
                        <NavLink
                          key={ch.to}
                          to={ch.to}
                          end={ch.to === '/admin/cms'}
                          onClick={() => setSidebarOpen(false)}
                          className={({ isActive }) =>
                            `block px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                              isActive
                                ? 'bg-orange-600 text-white font-bold shadow-xs'
                                : 'text-slate-600 hover:bg-orange-50 hover:text-orange-700'
                            }`
                          }
                        >
                          {tr(`nav.${ch.label}`, ch.label)}
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              );
            }
            return (
              <NavLink
                key={item.to}
                to={item.to!}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] transition-colors ${
                    isActive
                      ? 'bg-orange-600 text-white font-bold shadow-[0_2px_8px_rgba(234,88,12,0.25)]'
                      : 'text-slate-700 hover:bg-orange-50 hover:text-orange-700 font-medium'
                  }`
                }
              >
                <span className="shrink-0 w-4 h-4 flex items-center justify-center">{item.icon}</span>
                <span className="truncate">{tr(`nav.${item.label}`, item.label)}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-100 space-y-1 bg-slate-50/70">
          <Link
            to="/"
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-navy-900 hover:bg-orange-50 hover:text-orange-700 transition"
          >
            <ExternalLink className="w-3.5 h-3.5 text-orange-600" /> {tr('viewLiveSite')}
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> {tr('logout')}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 lg:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-navy-900 hover:bg-orange-50"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-navy-900 truncate leading-tight">{tr(`portalTitles.${title}`, title)}</p>
              <p className="text-[11px] text-slate-500 truncate">{user?.school?.name || tr('brand')}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              aria-label="Switch language"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-orange-200 bg-orange-50/70 text-xs font-bold text-orange-700 hover:bg-orange-100 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-orange-600" />
              <span>{lang === 'en' ? 'हिन्दी' : 'English'}</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => { setNotifOpen((o) => !o); loadNotifications(); }}
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative p-2 rounded-full border border-slate-200 text-slate-700 hover:border-orange-300 hover:bg-orange-50 cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-orange-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-white rounded-2xl shadow-xl border border-orange-100 z-50 overflow-hidden">
                  <div className="px-4 py-2.5 bg-orange-600 text-white flex items-center justify-between gap-2">
                    <span className="text-xs font-bold">{tr('notifications')}</span>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={handleMarkAllRead} className="text-[11px] font-semibold hover:underline flex items-center gap-1 cursor-pointer">
                        <CheckCheck className="w-3 h-3" /> {tr('markAllRead')}
                      </button>
                      {notifications.length > 0 && (
                        <button
                          type="button"
                          onClick={async () => {
                            await api.delete('/notifications');
                            loadNotifications();
                          }}
                          className="text-[11px] font-semibold hover:underline text-orange-100 hover:text-white cursor-pointer"
                          title={lang === 'hi' ? 'सभी सूचनाएँ हटाएँ' : 'Clear all notifications'}
                        >
                          {lang === 'hi' ? 'सभी हटाएँ' : 'Clear'}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="p-5 text-xs text-slate-500 text-center">{tr('noNotifications')}</p>
                    ) : (
                      notifications.slice(0, 20).map((n) => (
                        <div
                          key={n._id}
                          className={`p-3.5 text-left flex items-start gap-2 hover:bg-orange-50/50 transition ${!n.isRead ? 'bg-orange-50/70' : ''}`}
                        >
                          <div
                            className="flex-1 min-w-0 cursor-pointer"
                            onClick={async () => {
                              if (!n.isRead) await api.patch(`/notifications/${n._id}/read`);
                              setNotifOpen(false);
                              loadNotifications();
                              if (n.link) navigate(n.link);
                            }}
                          >
                            <p className="text-xs font-bold text-navy-900">{n.title}</p>
                            <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2">{n.message}</p>
                            <p className="text-[10px] text-slate-400 mt-1">{formatDateTime(n.createdAt)}</p>
                          </div>
                          <button
                            type="button"
                            onClick={async (e) => {
                              e.stopPropagation();
                              await api.delete(`/notifications/${n._id}`);
                              loadNotifications();
                            }}
                            aria-label="Delete notification"
                            className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="hidden sm:flex items-center gap-2.5 pl-3 border-l border-slate-200">
              <div className="w-8 h-8 rounded-full bg-orange-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                {user?.name?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              <div className="leading-tight">
                <p className="text-xs font-bold text-navy-900 max-w-[140px] truncate">{user?.name}</p>
                <p className="text-[10px] font-semibold text-orange-600">{tr(`roles.${roleLabel}`, roleLabel)}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-5 lg:p-6 max-w-[1560px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Mandatory First-Login Password Change Gate */}
      {user?.mustChangePassword && (
        <div className="fixed inset-0 z-[120] bg-navy-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleForcedPasswordChange} className="bg-white rounded-3xl max-w-md w-full p-7 shadow-2xl border border-orange-200 space-y-4">
            <div className="orange-accent-bar w-20 rounded-full" />
            <h2 className="text-xl font-extrabold text-navy-900">{tr('auth.changePasswordRequired', 'Password Change Required')}</h2>
            <p className="text-xs text-slate-600 leading-relaxed">{tr('auth.changePasswordNote')}</p>
            <Field label={tr('auth.currentPassword', 'Current / Temporary Password')} required>
              <input type="password" className={inputCls} required value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} />
            </Field>
            <Field label={tr('auth.newPassword', 'New Password (min 8 characters)')} required>
              <input type="password" minLength={8} className={inputCls} required value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} />
            </Field>
            <Field label={tr('auth.confirmPassword', 'Confirm New Password')} required>
              <input type="password" minLength={8} className={inputCls} required value={pwForm.confirmPassword} onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })} />
            </Field>
            <div className="flex items-center justify-between pt-2">
              <Button variant="ghost" size="sm" onClick={handleLogout}>{tr('logout', 'Sign Out')}</Button>
              <Button type="submit" disabled={pwBusy}>{pwBusy ? tr('loading') : tr('auth.updatePassword', 'Update Password')}</Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
