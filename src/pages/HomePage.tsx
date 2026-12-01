import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search, Recycle, Shield,
  Database, Users, Globe, CreditCard,
  Sun, Moon
} from 'lucide-react';
import { useDarkMode } from '../context/DarkModeContext';
import { useLanguage } from '../context/LanguageContext';
import SearchBar from '../components/search/SearchBar';
import { useRecentSearches } from '../hooks/useRecentSearches';

export default function HomePage() {
  const [query, setQuery] = useState('');
  const { addSearch } = useRecentSearches();
  const { dark, toggleDark } = useDarkMode();
  const { t } = useLanguage();

  const handleSearch = () => {
    if (query.trim()) {
      addSearch(query);
      window.location.href = `/search?q=${encodeURIComponent(query.trim())}`;
    }
  };

  const examples = ['Amianto', '16 02 13*', 'Solventi', 'Oli minerali', 'Resine'];

  return (
    <div>
      {/* Hero Section - gradient verde solo qui, non su tutto */}
      <section className="relative" style={{ background: 'var(--bg-header-gradient)' }}>
        <div className="max-w-5xl mx-auto px-4 py-20 sm:py-28 text-center">
          <div className="inline-flex items-center gap-2 bg-black/10 backdrop-blur px-4 py-2 rounded-full text-sm mb-6">
            <Database className="w-4 h-4" style={{ color: 'var(--accent-light)' }} />
            {t('home.badge')}
          </div>

          <h1 className="text-4xl sm:text-6xl font-black tracking-tight mb-4 text-white" dangerouslySetInnerHTML={{ __html: t('home.title') }} />
          
          <p className="text-lg sm:text-xl text-white/80 mb-10 max-w-2xl mx-auto leading-relaxed">
            {t('home.subtitle')}
          </p>

          {/* Search */}
          <div className="max-w-2xl mx-auto mb-6">
            <SearchBar
              value={query}
              onChange={setQuery}
              onSearch={handleSearch}
              placeholder={t('home.search_placeholder')}
            />
          </div>

          {/* Quick examples */}
          <div className="flex flex-wrap justify-center gap-2 mb-8">
            {examples.map(ex => (
              <button
                key={ex}
                onClick={() => { setQuery(ex); }}
                className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-full text-sm transition backdrop-blur text-white"
              >
                🔍 {ex}
              </button>
            ))}
          </div>

          {/* Dark Mode Toggle */}
          <div className="flex justify-center mb-8">
            <button
              onClick={toggleDark}
              className="flex items-center gap-2 px-5 py-2.5 bg-white/10 hover:bg-white/20 rounded-xl backdrop-blur transition text-sm text-white"
              aria-label={dark ? 'Passa alla modalità chiara' : 'Passa alla modalità scura'}
            >
              {dark ? (
                <><Sun className="w-4 h-4" /><span>{t('dark.light')}</span></>
              ) : (
                <><Moon className="w-4 h-4" /><span>{t('dark.dark')}</span></>
              )}
            </button>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-3xl mx-auto">
            <Stat icon={<Recycle />} value="20+" label={t('home.stats_codes')} />
            <Stat icon={<Users />} value="12" label={t('home.stats_companies')} />
            <Stat icon={<Shield />} value="100%" label={t('home.stats_auth')} />
            <Stat icon={<Globe />} value="20" label={t('home.stats_regions')} />
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16" style={{ backgroundColor: 'var(--bg-primary)' }}>
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold mb-3" style={{ color: 'var(--text-primary)' }}>{t('home.how')}</h2>
            <p className="max-w-xl mx-auto" style={{ color: 'var(--text-secondary)' }}>{t('home.how_desc')}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <FeatureCard
              step="01"
              icon={<Search className="w-8 h-8" />}
              title={t('home.step1')}
              description={t('home.step1_desc')}
              color="bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800"
              iconColor="text-blue-600 dark:text-blue-400"
            />
            <FeatureCard
              step="02"
              icon={<CreditCard className="w-8 h-8" />}
              title={t('home.step2')}
              description={t('home.step2_desc')}
              color="bg-emerald-50 dark:bg-emerald-950 border-emerald-200 dark:border-emerald-800"
              iconColor="text-emerald-600 dark:text-emerald-400"
            />
            <FeatureCard
              step="03"
              icon={<Shield className="w-8 h-8" />}
              title={t('home.step3')}
              description={t('home.step3_desc')}
              color="bg-purple-50 dark:bg-purple-950 border-purple-200 dark:border-purple-800"
              iconColor="text-purple-600 dark:text-purple-400"
            />
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 text-center" style={{ background: 'var(--bg-header-gradient)' }}>
        <div className="max-w-3xl mx-auto px-4">
          <h2 className="text-3xl font-bold mb-4 text-white">Pronto a iniziare?</h2>
          <p className="mb-8 text-lg text-white/80">
            Registrati gratuitamente e sblocca il tuo primo codice EER a €9,99.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link
              to="/search"
              className="px-8 py-3 bg-white rounded-xl font-bold hover:bg-gray-100 transition"
              style={{ color: 'var(--accent-hover)' }}
            >
              {t('home.cta1')}
            </Link>
            <Link
              to="/register"
              className="px-8 py-3 border-2 border-white text-white rounded-xl font-bold hover:bg-white/10 transition"
            >
              {t('home.cta2')}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

function Stat({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <div className="bg-white/15 backdrop-blur rounded-xl p-4 border border-white/20">
      <div className="flex justify-center mb-2">{icon}</div>
      <div className="text-2xl font-bold text-white">{value}</div>
      <div className="text-xs text-white/70">{label}</div>
    </div>
  );
}

function FeatureCard({
  step,
  icon,
  title,
  description,
  color,
  iconColor,
}: {
  step: string;
  icon: React.ReactNode;
  title: string;
  description: string;
  color: string;
  iconColor: string;
}) {
  return (
    <div className={`p-6 rounded-2xl border-2 bg-white dark:bg-gray-800 ${color}`}>
      <div className="flex items-center gap-3 mb-3">
        <span className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>{step}</span>
        <div className={`p-2 rounded-xl ${iconColor}`}>{icon}</div>
      </div>
      <h3 className="text-lg font-bold mb-2" style={{ color: 'var(--text-primary)' }}>{title}</h3>
      <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{description}</p>
    </div>
  );
}
