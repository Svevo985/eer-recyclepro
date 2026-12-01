import { Recycle, Shield, Zap, Database, Lock, BarChart3, Globe } from 'lucide-react';
import { useDarkMode } from '../../context/DarkModeContext';

// ============================================================
// Footer
// ============================================================

export default function Footer() {
  const { dark } = useDarkMode();
  const bg = dark ? '#0f172a' : '#ffffff';
  const textColor = dark ? '#d1d5db' : '#374151';
  const linkColor = dark ? '#6b7280' : '#6b7280';
  const headingColor = dark ? '#ffffff' : '#111827';
  const borderColor = dark ? '#334155' : '#e5e7eb';

  return (
    <footer
      className="py-12"
      style={{ backgroundColor: bg, color: textColor }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8" style={{ color: textColor }}>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="md:col-span-1">
            <div className="flex items-center gap-2 mb-4">
              <div className="bg-emerald-600 p-2 rounded-lg">
                <Recycle className="w-5 h-5 text-white" />
              </div>
              <span style={{ color: headingColor, fontWeight: 700, fontSize: '1.125rem' }}>EER RecyclePro</span>
            </div>
            <p className="text-sm leading-relaxed" style={{ color: linkColor }}>
              Piattaforma professionale per la consultazione codici EER,
              normativa di smaltimento e aziende autorizzate in Italia.
            </p>
          </div>

          {/* Links */}
          <div>
            <h3 className="mb-3 text-sm uppercase tracking-wider font-semibold" style={{ color: headingColor }}>Piattaforma</h3>
            <ul className="space-y-2 text-sm">
              <li><a href="#" className="transition" style={{ color: linkColor }} onMouseEnter={e => (e.currentTarget.style.color = '#10b981')} onMouseLeave={e => (e.currentTarget.style.color = linkColor)}>Ricerca Codici EER</a></li>
              <li><a href="#" className="transition" style={{ color: linkColor }} onMouseEnter={e => (e.currentTarget.style.color = '#10b981')} onMouseLeave={e => (e.currentTarget.style.color = linkColor)}>Aziende Autorizzate</a></li>
              <li><a href="#" className="transition" style={{ color: linkColor }} onMouseEnter={e => (e.currentTarget.style.color = '#10b981')} onMouseLeave={e => (e.currentTarget.style.color = linkColor)}>Normative</a></li>
              <li><a href="#" className="transition" style={{ color: linkColor }} onMouseEnter={e => (e.currentTarget.style.color = '#10b981')} onMouseLeave={e => (e.currentTarget.style.color = linkColor)}>API per Sviluppatori</a></li>
            </ul>
          </div>

          <div>
            <h3 className="mb-3 text-sm uppercase tracking-wider font-semibold" style={{ color: headingColor }}>Risorse</h3>
            <ul className="space-y-2 text-sm">
              <li><a href="#" className="transition" style={{ color: linkColor }} onMouseEnter={e => (e.currentTarget.style.color = '#10b981')} onMouseLeave={e => (e.currentTarget.style.color = linkColor)}>Documentazione Tecnica</a></li>
              <li><a href="#" className="transition" style={{ color: linkColor }} onMouseEnter={e => (e.currentTarget.style.color = '#10b981')} onMouseLeave={e => (e.currentTarget.style.color = linkColor)}>Guida all'Uso</a></li>
              <li><a href="#" className="transition" style={{ color: linkColor }} onMouseEnter={e => (e.currentTarget.style.color = '#10b981')} onMouseLeave={e => (e.currentTarget.style.color = linkColor)}>FAQ</a></li>
              <li><a href="#" className="transition" style={{ color: linkColor }} onMouseEnter={e => (e.currentTarget.style.color = '#10b981')} onMouseLeave={e => (e.currentTarget.style.color = linkColor)}>Supporto</a></li>
            </ul>
          </div>

          <div>
            <h3 className="mb-3 text-sm uppercase tracking-wider font-semibold" style={{ color: headingColor }}>Legale</h3>
            <ul className="space-y-2 text-sm">
              <li><a href="#" className="transition" style={{ color: linkColor }} onMouseEnter={e => (e.currentTarget.style.color = '#10b981')} onMouseLeave={e => (e.currentTarget.style.color = linkColor)}>Privacy Policy</a></li>
              <li><a href="#" className="transition" style={{ color: linkColor }} onMouseEnter={e => (e.currentTarget.style.color = '#10b981')} onMouseLeave={e => (e.currentTarget.style.color = linkColor)}>Termini di Servizio</a></li>
              <li><a href="#" className="transition" style={{ color: linkColor }} onMouseEnter={e => (e.currentTarget.style.color = '#10b981')} onMouseLeave={e => (e.currentTarget.style.color = linkColor)}>Cookie Policy</a></li>
              <li><a href="#" className="transition" style={{ color: linkColor }} onMouseEnter={e => (e.currentTarget.style.color = '#10b981')} onMouseLeave={e => (e.currentTarget.style.color = linkColor)}>GDPR</a></li>
            </ul>
          </div>
        </div>

        {/* Architettura preview */}
        <div className="mt-10 pt-8" style={{ borderTop: `1px solid ${borderColor}` }}>
          <div className="flex flex-wrap justify-center gap-6 text-xs">
            <span className="flex items-center gap-1.5" style={{ color: linkColor }}>
              <Database className="w-3.5 h-3.5" /> PostgreSQL
            </span>
            <span className="flex items-center gap-1.5" style={{ color: linkColor }}>
              <Zap className="w-3.5 h-3.5" /> Redis Cache
            </span>
            <span className="flex items-center gap-1.5" style={{ color: linkColor }}>
              <Shield className="w-3.5 h-3.5" /> JWT Auth
            </span>
            <span className="flex items-center gap-1.5" style={{ color: linkColor }}>
              <Lock className="w-3.5 h-3.5" /> Stripe Payments
            </span>
            <span className="flex items-center gap-1.5" style={{ color: linkColor }}>
              <BarChart3 className="w-3.5 h-3.5" /> 50K Scalability
            </span>
            <span className="flex items-center gap-1.5" style={{ color: linkColor }}>
              <Globe className="w-3.5 h-3.5" /> Italia
            </span>
          </div>
        </div>

        <div className="mt-6 pt-6 text-center text-xs" style={{ borderTop: `1px solid ${borderColor}` }}>
          © 2025 EER RecyclePro. Tutti i diritti riservati.
          <span className="ml-2" style={{ color: dark ? '#6b7280' : '#6b7280' }}>
            Architettura progettata per ~50.000 utenti concurrenti
          </span>
        </div>
      </div>
    </footer>
  );
}
