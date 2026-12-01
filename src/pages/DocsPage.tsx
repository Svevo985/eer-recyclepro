// ============================================================
// DocsPage — Guida all'Uso (User-Facing)
// ============================================================

import { useState } from 'react';
import {
  Search, CreditCard, Shield, Book, ArrowRight,
  Users
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

interface AccordionItem {
  q: string;
  a: string;
}

export default function DocsPage() {
  const { t } = useLanguage();
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const faqs: AccordionItem[] = [
    { q: t('docs.faq_1_q'), a: t('docs.faq_1_a') },
    { q: t('docs.faq_2_q'), a: t('docs.faq_2_a') },
    { q: t('docs.faq_3_q'), a: t('docs.faq_3_a') },
  ];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-900">
      {/* Hero */}
      <section className="bg-gradient-to-br from-emerald-900 via-teal-800 to-emerald-900 text-white pt-28 pb-20">
        <div className="max-w-5xl mx-auto px-4 text-center">
          <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur px-4 py-2 rounded-full text-sm mb-6">
            <Book className="w-4 h-4 text-emerald-300" />
            Guida all'Uso
          </div>
          <h1 className="text-4xl sm:text-5xl font-black tracking-tight mb-4">
            {t('docs.title')}
          </h1>
          <p className="text-lg text-emerald-100 max-w-2xl mx-auto leading-relaxed">
            {t('docs.how_works_desc')}
          </p>
        </div>
      </section>

      {/* Who is it for */}
      <section className="py-16 bg-white dark:bg-gray-900">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-3">{t('docs.who')}</h2>
            <p className="text-gray-600 dark:text-gray-400 max-w-xl mx-auto">
              {t('docs.who_desc')}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
            {['Gestori Rifiuti', 'Aziende Smaltimento', 'Consulenti Ambientali', 'Cittadini'].map(item => (
              <div
                key={item}
                className="p-6 rounded-2xl border-2 border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800 text-center hover:shadow-lg transition"
              >
                <div className="w-12 h-12 mx-auto mb-4 bg-emerald-100 dark:bg-emerald-900/50 rounded-xl flex items-center justify-center">
                  <Users className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                </div>
                <h3 className="font-bold text-gray-900 dark:text-gray-100">{item}</h3>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-16 bg-gray-50 dark:bg-slate-900">
        <div className="max-w-5xl mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-3">{t('docs.how_works')}</h2>
            <p className="text-gray-600 dark:text-gray-400">
              {t('docs.how_works_desc')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              { icon: Search, step: '1', title: 'Cerca', desc: 'Cerca un codice EER o una parola chiave nella nostra banca dati.' },
              { icon: CreditCard, step: '2', title: 'Sblocca', desc: 'Acquista l\'accesso a un codice per €9,99 con Stripe.' },
              { icon: Shield, step: '3', title: 'Consulta', desc: 'Visualizza informazioni complete su smaltimento e normative.' },
            ].map(item => (
              <div key={item.step} className="relative">
                <div className="p-6 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 shadow-sm">
                  <div className="flex items-center gap-4 mb-4">
                    <div className="w-12 h-12 bg-emerald-600 text-white rounded-xl flex items-center justify-center font-bold text-xl">
                      {item.step}
                    </div>
                    <item.icon className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-2">{item.title}</h3>
                  <p className="text-gray-600 dark:text-gray-400 text-sm">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Site Pages */}
      <section className="py-16 bg-white dark:bg-gray-900">
        <div className="max-w-5xl mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-3">{t('docs.pages')}</h2>
          </div>

          <div className="space-y-4">
            {[
              { href: '/', desc: t('docs.home') },
              { href: '/search', desc: t('docs.search') },
              { href: '/dashboard', desc: t('docs.dashboard') },
              { href: '/docs', desc: t('docs.docs') },
            ].map(page => (
              <Link
                key={page.href}
                to={page.href}
                className="flex items-center gap-4 p-5 rounded-xl border-2 border-gray-200 dark:border-gray-800 hover:border-emerald-400 hover:shadow-md transition bg-gray-50 dark:bg-gray-800 group"
              >
                <ArrowRight className="w-5 h-5 text-emerald-600 dark:text-emerald-400 group-hover:translate-x-1 transition-transform" />
                <div>
                  <div className="text-sm font-medium text-emerald-600 dark:text-emerald-400">{page.href}</div>
                  <div className="text-gray-900 dark:text-gray-100 font-semibold">{page.desc}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-16 bg-gray-50 dark:bg-slate-900">
        <div className="max-w-3xl mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-3">{t('docs.faq_title')}</h2>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, i) => (
              <div
                key={i}
                className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 overflow-hidden"
              >
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full flex items-center justify-between p-5 text-left"
                >
                  <span className="font-semibold text-gray-900 dark:text-gray-100">{faq.q}</span>
                  <ArrowRight
                    className={`w-5 h-5 text-emerald-600 dark:text-emerald-400 transition-transform ${
                      openFaq === i ? 'rotate-90' : ''
                    }`}
                  />
                </button>
                {openFaq === i && (
                  <div className="px-5 pb-5 text-gray-600 dark:text-gray-400 text-sm leading-relaxed border-t border-gray-100 dark:border-gray-800 pt-4">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-center">
        <div className="max-w-3xl mx-auto px-4">
          <h2 className="text-3xl font-bold mb-4">Inizia Ora</h2>
          <p className="text-emerald-100 mb-8 text-lg">
            Registrati gratuitamente e cerca il tuo primo codice EER.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link
              to="/register"
              className="px-8 py-3 bg-white text-emerald-700 rounded-xl font-bold hover:bg-emerald-50 transition"
            >
              Registrati Gratis
            </Link>
            <Link
              to="/search"
              className="px-8 py-3 border-2 border-white text-white rounded-xl font-bold hover:bg-white/10 transition"
            >
              Vai alla Ricerca
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
