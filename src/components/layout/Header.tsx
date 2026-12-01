// ============================================================
// Header.tsx — Barra di navigazione principale con Menu Utente a Tendina
// ============================================================

import { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Recycle, Search, FileText, Menu, X, Sun, Moon,
  LayoutDashboard, LogIn, LogOut, UserPlus,
  ChevronDown, ShieldCheck
} from 'lucide-react';
import { useDarkMode } from '../../context/DarkModeContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

// ============================================================
// Header Component
// ============================================================

export default function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const { dark, toggleDark } = useDarkMode();
  const { user, isAuthenticated, logout, activeRole, switchRole } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const location = useLocation();

  // Detect scroll for header style
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname]);

  // Close mobile menu and dropdown on escape or click outside
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setUserMenuOpen(false);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Ruolo utente
  const isUserAdmin = isAuthenticated && ((user?.role || activeRole) === 'admin');
  const userRoleBadge = isUserAdmin ? '👑 Amministratore' : '🏢 Utente / Operatore EER';

  // Nav items — updated with translations and Admin CRUD link
  const navItems = [
    { href: '/', label: t('nav.home'), icon: LayoutDashboard },
    { href: '/search', label: t('nav.search'), icon: Search },
    { href: '/docs', label: t('nav.docs'), icon: FileText },
    ...(isUserAdmin ? [{ href: '/dashboard?tab=admin', label: 'Menu CRUD Censimento Hub', icon: ShieldCheck, highlight: true }] : []),
  ];

  const isActive = (href: string) => location.pathname === href || (href.includes('tab=admin') && location.search.includes('tab=admin'));

  return (
    <>
      {/* Header */}
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled
            ? 'bg-white/90 dark:bg-gray-900/90 backdrop-blur-lg shadow-lg border-b border-gray-200/50 dark:border-gray-800/50'
            : dark
              ? 'bg-gray-900/90 backdrop-blur-lg shadow-lg border-b border-gray-800/50'
              : 'bg-white/95 backdrop-blur-lg shadow-lg border-b border-gray-200/50'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 lg:h-18">
            {/* Brand */}
            <Link to="/" className="flex items-center gap-2.5 group">
              <div className="bg-emerald-600 p-1.5 rounded-lg group-hover:bg-emerald-500 transition-colors">
                <Recycle className="w-5 h-5 text-white" />
              </div>
              <div>
                <span className={`text-lg font-bold transition-colors ${
                  (scrolled || !dark) ? 'text-gray-900 dark:text-white' : 'text-white'
                }`}>
                  EER RecyclePro
                </span>
              </div>
            </Link>

            {/* Desktop Nav */}
            <nav className="hidden lg:flex items-center gap-1.5">
              {navItems.map(item => (
                <Link
                  key={item.href}
                  to={item.href}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition shadow-sm ${
                    (item as any).highlight
                      ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-amber-500/30 ring-2 ring-amber-400/40'
                      : isActive(item.href)
                        ? (scrolled || !dark)
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                          : 'bg-white/20 text-white'
                        : (scrolled || !dark)
                          ? 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800'
                          : 'text-white/80 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <item.icon className="w-4 h-4" />
                  {item.label}
                </Link>
              ))}
            </nav>

            {/* Desktop Right Section */}
            <div className="hidden lg:flex items-center gap-2">
              {/* Language Toggle */}
              <button
                onClick={() => setLang(lang === 'it' ? 'en' : 'it')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                  (scrolled || !dark)
                    ? 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700'
                    : (dark ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700')
                }`}
                aria-label="Switch language"
              >
                <span>{lang === 'it' ? '🇮🇹' : '🇬🇧'}</span>
                <span>{lang === 'it' ? 'IT' : 'EN'}</span>
              </button>

              {/* Dark Mode Toggle */}
              <button
                onClick={toggleDark}
                className={`p-2 rounded-lg transition ${
                  (scrolled || !dark)
                    ? 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800'
                    : (dark ? 'text-white/80 hover:text-white hover:bg-white/10' : 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800')
                }`}
                aria-label={dark ? 'Light mode' : 'Dark mode'}
              >
                {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              {/* Auth Section */}
              {isAuthenticated ? (
                <div className="relative" ref={menuRef}>
                  {/* Trigger Button col Menu a Tendina */}
                  <button
                    onClick={() => setUserMenuOpen(!userMenuOpen)}
                    className={`flex items-center gap-2.5 px-3 py-1.5 rounded-xl transition border ${
                      userMenuOpen
                        ? 'ring-2 ring-emerald-500 border-emerald-500'
                        : (scrolled || !dark)
                          ? 'bg-gray-100 hover:bg-gray-200 border-gray-200 text-gray-800 dark:bg-gray-800 dark:hover:bg-gray-700 dark:border-gray-700 dark:text-gray-100'
                          : 'bg-white/15 hover:bg-white/25 border-white/20 text-white'
                    }`}
                  >
                    {/* Avatar Circle */}
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center font-bold text-sm shadow-inner relative">
                      {user?.name?.charAt(0).toUpperCase() || user?.email?.charAt(0).toUpperCase() || 'U'}
                      <span className="w-2.5 h-2.5 bg-emerald-400 border-2 border-white dark:border-gray-900 rounded-full absolute -bottom-0.5 -right-0.5" />
                    </div>

                    <div className="text-left hidden sm:block">
                      <div className="text-xs font-bold truncate max-w-[120px]">
                        {user?.name || user?.email?.split('@')[0]}
                      </div>
                      <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                        {isUserAdmin ? '👑 Admin' : '🏢 Azienda / Riciclo'}
                      </div>
                    </div>

                    <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${userMenuOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {/* Dropdown Menu */}
                  {userMenuOpen && (
                    <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl shadow-2xl overflow-hidden z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                      {/* User Header Info Card */}
                      <div className="p-4 bg-gradient-to-r from-emerald-600/10 to-teal-600/10 dark:from-emerald-950/40 dark:to-teal-950/40 border-b border-gray-100 dark:border-gray-800">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center font-bold text-lg shadow-md">
                            {user?.name?.charAt(0).toUpperCase() || user?.email?.charAt(0).toUpperCase()}
                          </div>
                          <div className="overflow-hidden">
                            <h4 className="font-bold text-sm text-gray-900 dark:text-white truncate">
                              {user?.name || 'Utente EER RecyclePro'}
                            </h4>
                            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                              {user?.email}
                            </p>
                          </div>
                        </div>

                        {/* Badge Ruolo e Switcher Ruoli Demo */}
                        <div className="mt-3 pt-2.5 border-t border-emerald-500/20 text-xs">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-gray-500 dark:text-gray-400 font-medium text-[11px]">Seleziona Ruolo Demo:</span>
                            <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                              isUserAdmin
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-300'
                                : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300'
                            }`}>
                              {isUserAdmin ? '👑 Admin' : '🏢 Utente'}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-1.5 p-1 bg-gray-100 dark:bg-gray-800/80 rounded-xl border border-gray-200 dark:border-gray-700">
                            <button
                              onClick={() => switchRole('admin')}
                              className={`py-1.5 px-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 ${
                                isUserAdmin
                                  ? 'bg-amber-500 text-white shadow-md'
                                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                              }`}
                            >
                              <span>👑 Admin</span>
                            </button>

                            <button
                              onClick={() => switchRole('user')}
                              className={`py-1.5 px-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 ${
                                !isUserAdmin
                                  ? 'bg-emerald-600 text-white shadow-md'
                                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                              }`}
                            >
                              <span>🏢 Utente</span>
                            </button>
                          </div>
                          <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-1.5 text-center">
                            {isUserAdmin ? '👑 Admin: Schede sbloccate + Menu CRUD Hub' : '🏢 Utente: Cerca hub e sblocca schede EER'}
                          </p>
                        </div>
                      </div>

                      {/* Menu Voci Operative */}
                      <div className="p-2 space-y-1">
                        <Link
                          to="/dashboard"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 hover:text-emerald-700 dark:hover:text-emerald-400 transition"
                        >
                          <LayoutDashboard className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          <div className="flex flex-col">
                            <span>Dashboard Riservata</span>
                            <span className="text-[10px] text-gray-400">Panoramica ed attività</span>
                          </div>
                        </Link>
                      </div>

                      {/* Footer Logout */}
                      <div className="p-2 border-t border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/50">
                        <button
                          onClick={() => {
                            setUserMenuOpen(false);
                            logout();
                          }}
                          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>Disconnetti (Logout)</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Link
                    to="/login"
                    className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-bold hover:bg-emerald-700 transition shadow-md shadow-emerald-600/20"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{t('nav.login')}</span>
                  </Link>
                  <Link
                    to="/register"
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition border ${
                      (scrolled || !dark)
                        ? 'border-gray-300 text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800'
                        : 'border-white/40 text-white hover:bg-white/10'
                    }`}
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>{t('nav.register')}</span>
                  </Link>
                </div>
              )}
            </div>

            {/* Mobile Menu Button */}
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className={`lg:hidden p-2 rounded-lg transition ${
                  (scrolled || !dark)
                  ? 'text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800'
                  : 'text-white hover:bg-white/10'
              }`}
              aria-label="Toggle menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Menu Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 top-16 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile Menu Panel */}
      <div
        className={`fixed top-16 right-0 z-40 w-72 max-w-[85vw] h-[calc(100vh-4rem)] overflow-y-auto transition-transform duration-300 lg:hidden ${
          mobileOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="bg-white dark:bg-gray-900 border-l border-gray-200 dark:border-gray-800 p-6">
          {/* Nav Items */}
          <nav className="space-y-1 mb-6">
            {navItems.map(item => (
              <Link
                key={item.href}
                to={item.href}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg text-base font-medium transition ${
                  isActive(item.href)
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                    : 'text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800'
                }`}
              >
                <item.icon className="w-5 h-5" />
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Language Toggle */}
          <div className="mb-4">
            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-2 uppercase tracking-wider">
              Lingua / Language
            </label>
            <div className="flex gap-2">
              <button
                onClick={() => setLang('it')}
                className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition ${
                  lang === 'it'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-400'
                }`}
              >
                🇮🇹 Italiano
              </button>
              <button
                onClick={() => setLang('en')}
                className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition ${
                  lang === 'en'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-400'
                }`}
              >
                🇬🇧 English
              </button>
            </div>
          </div>

          {/* Dark Mode Toggle */}
          <div className="mb-4">
            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-2 uppercase tracking-wider">
              Tema / Theme
            </label>
            <button
              onClick={toggleDark}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition"
            >
              {dark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              <span className="font-medium">{dark ? 'Light Mode' : 'Dark Mode'}</span>
            </button>
          </div>

          {/* Auth Section Mobile */}
          {isAuthenticated ? (
            <div className="pt-4 border-t border-gray-200 dark:border-gray-800 space-y-3">
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800">
                <div className="text-xs font-bold text-gray-900 dark:text-white truncate">
                  {user?.name || user?.email}
                </div>
                <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5">
                  {userRoleBadge}
                </div>
              </div>
              <Link
                to="/dashboard"
                className="flex items-center gap-3 px-4 py-3 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 font-medium"
              >
                <LayoutDashboard className="w-5 h-5" />
                Dashboard Riservata
              </Link>
              <button
                onClick={logout}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 font-bold transition"
              >
                <LogOut className="w-5 h-5" />
                Disconnetti (Logout)
              </button>
            </div>
          ) : (
            <div className="pt-4 border-t border-gray-200 dark:border-gray-800 space-y-2">
              <Link
                to="/login"
                className="flex items-center gap-3 px-4 py-3 rounded-lg bg-emerald-600 text-white font-bold"
              >
                <LogIn className="w-5 h-5" />
                {t('nav.login')}
              </Link>
              <Link
                to="/register"
                className="flex items-center gap-3 px-4 py-3 rounded-lg border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 font-medium hover:bg-gray-100 dark:hover:bg-gray-800 transition"
              >
                <UserPlus className="w-5 h-5" />
                {t('nav.register')}
              </Link>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
