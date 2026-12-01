import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus, Eye, EyeOff, Recycle, Shield, Search, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

// ============================================================
// RegisterPage - Registrazione (Split-Screen)
// ============================================================

export default function RegisterPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const { register, loading } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name || !email || !password) {
      setError('Compila tutti i campi');
      return;
    }

    if (password !== confirmPassword) {
      setError('Le password non coincidono');
      return;
    }

    if (password.length < 8) {
      setError('La password deve avere almeno 8 caratteri');
      return;
    }

    try {
      await register(email, name, password);
      navigate('/login');
    } catch (err: any) {
      setError(err.message || 'Errore durante la registrazione');
    }
  };

  return (
    <div className="min-h-screen flex pt-16 lg:pt-0">
      {/* ====== PANNELLO SINISTRO — BRANDING ====== */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-900 text-white flex-col justify-between p-12 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-white/5 rounded-full -translate-y-1/3 translate-x-1/3" />
        <div className="absolute bottom-0 left-0 w-60 h-60 bg-white/5 rounded-full translate-y-1/3 -translate-x-1/3" />

        <Link to="/" className="relative z-10 inline-flex items-center gap-2">
          <Recycle className="w-7 h-7 text-emerald-300" />
          <span className="font-bold text-xl">EER RecyclePro</span>
        </Link>

        <div className="relative z-10 space-y-6">
          <h1 className="text-4xl font-bold leading-tight">
            Crea il tuo account<br />in pochi clic
          </h1>
          <p className="text-emerald-200 text-lg leading-relaxed">
            Accedi alla piattaforma più completa per la gestione dei codici EER. Inizia gratis e scala quando vuoi.
          </p>

          <div className="flex flex-wrap gap-3">
            <span className="inline-flex items-center gap-1.5 bg-white/10 backdrop-blur-sm border border-white/20 px-3 py-1.5 rounded-full text-sm text-emerald-100">
              <Shield className="w-4 h-4 text-emerald-300" />
              Sicuro e conforme
            </span>
            <span className="inline-flex items-center gap-1.5 bg-white/10 backdrop-blur-sm border border-white/20 px-3 py-1.5 rounded-full text-sm text-emerald-100">
              <Search className="w-4 h-4 text-emerald-300" />
              Ricerca avanzata
            </span>
            <span className="inline-flex items-center gap-1.5 bg-white/10 backdrop-blur-sm border border-white/20 px-3 py-1.5 rounded-full text-sm text-emerald-100">
              <Check className="w-4 h-4 text-emerald-300" />
              Dashboard dedicata
            </span>
          </div>
        </div>

        <p className="relative z-10 text-emerald-300/60 text-sm">
          © 2025 EER RecyclePro — Tutti i diritti riservati
        </p>
      </div>

      {/* ====== PANNELLO DESTRO — FORM ====== */}
      <div className="w-full lg:w-1/2 bg-white dark:bg-slate-950 flex flex-col">
        <div className="px-8 py-6 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <Recycle className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            <span className="font-bold text-lg text-gray-900 dark:text-gray-100">EER RecyclePro</span>
          </div>
        </div>

        <div className="flex-1 flex items-center justify-center p-8">
          <div className="w-full max-w-md">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-2">{t('register.title')}</h2>
            <p className="text-gray-500 dark:text-gray-400 mb-8">{t('register.subtitle')}</p>

            <form onSubmit={handleSubmit}>
              {error && (
                <div className="mb-5 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl">
                  ⚠️ {error}
                </div>
              )}

              <div className="mb-5">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">{t('register.name')}</label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Mario Rossi"
                  className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition placeholder:text-gray-400 dark:placeholder:text-gray-500 text-gray-900 dark:text-gray-100 font-medium"
                />
              </div>

              <div className="mb-5">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">{t('login.email')}</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="nome@azienda.it"
                  className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition placeholder:text-gray-400 dark:placeholder:text-gray-500 text-gray-900 dark:text-gray-100 font-medium"
                />
              </div>

              <div className="mb-5">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">{t('register.password')}</label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Min. 8 caratteri"
                    className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition pr-12 placeholder:text-gray-400 dark:placeholder:text-gray-500 text-gray-900 dark:text-gray-100 font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300"
                  >
                    {showPass ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">{t('register.confirm_password')}</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  placeholder="Ripeti password"
                  className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition placeholder:text-gray-400 dark:placeholder:text-gray-500 text-gray-900 dark:text-gray-100 font-medium"
                />
              </div>

              <div className="mb-6 flex items-start gap-2 text-xs text-gray-500 dark:text-gray-400">
                <Check className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                <p>Registrandoti accetti i Termini di Servizio e la Privacy Policy. I dati sono gestiti conforme al GDPR.</p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-emerald-600 text-white rounded-xl font-semibold hover:bg-emerald-700 transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? (
                  '⏳ ' + t('register.loading')
                ) : (
                  <>
                    <UserPlus className="w-5 h-5" /> {t('register.submit')}
                  </>
                )}
              </button>
            </form>

            <p className="text-center mt-6 text-sm text-gray-500 dark:text-gray-400">
              {t('register.has_account')}{' '}
              <Link to="/login" className="text-emerald-600 font-semibold hover:underline">
                {t('register.login')}
              </Link>
            </p>
          </div>
        </div>

        <div className="px-8 py-4 border-t border-gray-100 dark:border-gray-800 text-center text-xs text-gray-400 dark:text-gray-500">
          © 2025 EER RecyclePro — Tutti i diritti riservati
        </div>
      </div>
    </div>
  );
}
