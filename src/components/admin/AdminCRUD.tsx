// ============================================================
// AdminCRUD.tsx — Gestione Censimento Materiali & Impianti Riciclo
// ============================================================

import { useState, useEffect } from 'react';
import { Plus, Trash2, Building2, Recycle, Shield, Check, AlertCircle, RefreshCw, Link as LinkIcon } from 'lucide-react';
import type { EERCode, DisposalCompany } from '../../types';

export default function AdminCRUD() {
  const [activeTab, setActiveTab] = useState<'materials' | 'companies' | 'mapping'>('materials');
  const [materials, setMaterials] = useState<EERCode[]>([]);
  const [companies, setCompanies] = useState<DisposalCompany[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Form Materiale EER
  const [codice, setCodice] = useState('');
  const [descrizione, setDescrizione] = useState('');
  const [categoria, setCategoria] = useState('');
  const [pericoloso, setPericoloso] = useState(false);
  const [istruzioni, setIstruzioni] = useState('');
  const [normativa] = useState('D.Lgs. 152/2006 (Testo Unico Ambientale)');
  const [noteDeposito] = useState('Raggruppamento temporaneo in recipienti etichettati');
  const [costi, setCosti] = useState('€150 - €300 / tonnellata');

  // Form Impianto / Azienda
  const [nomeAzienda, setNomeAzienda] = useState('');
  const [pIva, setPIva] = useState('');
  const [indirizzo, setIndirizzo] = useState('');
  const [regione, setRegione] = useState('Lombardia');
  const [telefono, setTelefono] = useState('');
  const [email, setEmail] = useState('');
  const [sitoWeb] = useState('');
  const [albo, setAlbo] = useState('');

  // Form Mapping
  const [selectedEERId, setSelectedEERId] = useState('');
  const [selectedCompanyId, setSelectedCompanyId] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [resEER, resComp] = await Promise.all([
        fetch('/api/eer'),
        fetch('/api/companies'),
      ]);
      const dataEER = await resEER.json();
      const dataComp = await resComp.json();

      if (dataEER.success) setMaterials(dataEER.data || []);
      if (dataComp.success) setCompanies(dataComp.data || []);
    } catch {
      // Ignora o fallback
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Crea Materiale EER in DB
  const handleCreateEER = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (!codice || !descrizione || !categoria) {
      setMessage({ type: 'error', text: 'Compila Codice, Descrizione e Categoria' });
      return;
    }

    try {
      const res = await fetch('/api/admin/eer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          codice,
          descrizione,
          pericoloso,
          categoria,
          istruzioni_smaltimento: istruzioni,
          normativa_riferimento: normativa,
          note_deposito_temporaneo: noteDeposito,
          costi_medio_smaltimento: costi,
        }),
      });

      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Errore salvataggio');

      setMessage({ type: 'success', text: `Materiale EER ${codice} storicizzato con successo nel Database PostgreSQL!` });
      setCodice('');
      setDescrizione('');
      setCategoria('');
      setIstruzioni('');
      loadData();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Errore durante la creazione del materiale' });
    }
  };

  // Crea Impianto / Azienda in DB
  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (!nomeAzienda) {
      setMessage({ type: 'error', text: 'Inserisci il nome del centro di smaltimento / impianto' });
      return;
    }

    try {
      const res = await fetch('/api/admin/companies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          nome_azienda: nomeAzienda,
          p_iva: pIva,
          indirizzo,
          regione,
          telefono,
          email,
          sito_web: sitoWeb,
          autorizzazione_albo: albo || 'Albo Gestori Ambientali N. MI-99182',
        }),
      });

      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Errore salvataggio impianto');

      setMessage({ type: 'success', text: `Centro ${nomeAzienda} salvato con successo nel Database!` });
      setNomeAzienda('');
      setPIva('');
      setIndirizzo('');
      setTelefono('');
      setEmail('');
      loadData();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Errore creazione impianto' });
    }
  };

  // Mappa Materiale → Impianto
  const handleCreateMapping = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (!selectedEERId || !selectedCompanyId) {
      setMessage({ type: 'error', text: 'Seleziona sia il Materiale EER che l\'Impianto' });
      return;
    }

    try {
      const res = await fetch(`/api/admin/eer/${selectedEERId}/companies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ companyId: selectedCompanyId }),
      });

      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Errore associazione');

      setMessage({ type: 'success', text: 'Associazione Impianto ↔ Materiale registrata in DB!' });
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Errore durante l\'associazione' });
    }
  };

  // Elimina EER
  const handleDeleteEER = async (id: string) => {
    if (!confirm('Sei sicuro di voler eliminare questo materiale EER dal Database?')) return;
    try {
      const res = await fetch(`/api/admin/eer/${id}`, { method: 'DELETE', credentials: 'include' });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: 'Materiale eliminato con successo dal DB.' });
        loadData();
      }
    } catch {
      setMessage({ type: 'error', text: 'Impossibile eliminare il materiale' });
    }
  };

  return (
    <div className="bg-white dark:bg-slate-850 rounded-2xl border border-gray-200 dark:border-gray-800 p-6 shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b border-gray-100 dark:border-gray-800">
        <div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Shield className="w-5 h-5 text-amber-500" />
            Censimento & Gestione CRUD Materiali Speciali
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Pannello Amministrativo per registrare nuovi Codici EER ed associare gli Impianti di Riciclo autorizzati su PostgreSQL.
          </p>
        </div>

        <button
          onClick={loadData}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg text-xs font-semibold transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Aggiorna DB
        </button>
      </div>

      {/* Alert Messaggi */}
      {message && (
        <div className={`p-4 rounded-xl mb-6 text-sm font-medium flex items-center gap-3 ${
          message.type === 'success'
            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
            : 'bg-red-50 text-red-800 border border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800'
        }`}>
          {message.type === 'success' ? <Check className="w-5 h-5 flex-shrink-0" /> : <AlertCircle className="w-5 h-5 flex-shrink-0" />}
          <span>{message.text}</span>
        </div>
      )}

      {/* Tabs Admin */}
      <div className="flex border-b border-gray-200 dark:border-gray-800 mb-6 gap-2">
        <button
          onClick={() => setActiveTab('materials')}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-bold border-b-2 transition ${
            activeTab === 'materials'
              ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
              : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
          }`}
        >
          <Recycle className="w-4 h-4" />
          Materiali & Codici EER ({materials.length})
        </button>

        <button
          onClick={() => setActiveTab('companies')}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-bold border-b-2 transition ${
            activeTab === 'companies'
              ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
              : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
          }`}
        >
          <Building2 className="w-4 h-4" />
          Centri & Impianti Riciclo ({companies.length})
        </button>

        <button
          onClick={() => setActiveTab('mapping')}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-bold border-b-2 transition ${
            activeTab === 'mapping'
              ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
              : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
          }`}
        >
          <LinkIcon className="w-4 h-4" />
          Ubicazione & Mappatura
        </button>
      </div>

      {/* TAB 1: Materiali EER */}
      {activeTab === 'materials' && (
        <div className="space-y-8">
          <form onSubmit={handleCreateEER} className="bg-gray-50 dark:bg-gray-900/60 p-6 rounded-2xl border border-gray-200 dark:border-gray-800">
            <h3 className="text-base font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-500" />
              Nuovo Censimento Materiale / Rifiuto Speciale (DB PostgreSQL)
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Codice EER (es. 16 02 13*)</label>
                <input
                  type="text"
                  required
                  placeholder="es. 16 02 14"
                  value={codice}
                  onChange={e => setCodice(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Categoria Rifiuto</label>
                <input
                  type="text"
                  required
                  placeholder="es. Apparecchiature Elettriche (RAEE)"
                  value={categoria}
                  onChange={e => setCategoria(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm"
                />
              </div>

              <div className="flex items-center gap-3 pt-6">
                <input
                  type="checkbox"
                  id="pericoloso"
                  checked={pericoloso}
                  onChange={e => setPericoloso(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 rounded"
                />
                <label htmlFor="pericoloso" className="text-xs font-bold text-red-600 dark:text-red-400">
                  Rifiuto Pericoloso (asterisco *)
                </label>
              </div>
            </div>

            <div className="mb-4">
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Descrizione Materiale</label>
              <input
                type="text"
                required
                placeholder="es. Apparecchiature fuori uso, contenenti componenti pericolosi"
                value={descrizione}
                onChange={e => setDescrizione(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Istruzioni Smaltimento & Riciclo</label>
                <textarea
                  rows={2}
                  placeholder="Istruzioni operative per lo scarico ed il riciclo..."
                  value={istruzioni}
                  onChange={e => setIstruzioni(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Costi Medi di Smaltimento</label>
                <input
                  type="text"
                  placeholder="es. €250 / tonnellata"
                  value={costi}
                  onChange={e => setCosti(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-sm transition shadow-md shadow-emerald-600/20"
            >
              Storicizza Materiale in Database PostgreSQL
            </button>
          </form>

          {/* Lista Materiali Salvati */}
          <div>
            <h4 className="text-sm font-bold text-gray-900 dark:text-white mb-3">Elenco Materiali Censiti in DB ({materials.length})</h4>
            <div className="overflow-x-auto border border-gray-200 dark:border-gray-800 rounded-xl">
              <table className="w-full text-left text-xs text-gray-600 dark:text-gray-300">
                <thead className="bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 font-bold uppercase text-[10px]">
                  <tr>
                    <th className="p-3">Codice EER</th>
                    <th className="p-3">Descrizione</th>
                    <th className="p-3">Categoria</th>
                    <th className="p-3">Tipo</th>
                    <th className="p-3 text-right">Azioni</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {materials.map(m => (
                    <tr key={m.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/40 transition">
                      <td className="p-3 font-bold font-mono text-emerald-600 dark:text-emerald-400">{m.codice}</td>
                      <td className="p-3">{m.descrizione}</td>
                      <td className="p-3">{m.categoria}</td>
                      <td className="p-3">
                        {m.pericoloso ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300 border border-red-300">
                            Pericoloso *
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300">
                            Non Pericoloso
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() => handleDeleteEER(m.id)}
                          className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition"
                          title="Elimina da DB"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Centri di Smaltimento / Impianti */}
      {activeTab === 'companies' && (
        <div className="space-y-8">
          <form onSubmit={handleCreateCompany} className="bg-gray-50 dark:bg-gray-900/60 p-6 rounded-2xl border border-gray-200 dark:border-gray-800">
            <h3 className="text-base font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-500" />
              Nuovo Centro di Smaltimento / Impianto di Riciclo
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Nome Impianto / Azienda</label>
                <input
                  type="text"
                  required
                  placeholder="es. EcoRiciclo SpA"
                  value={nomeAzienda}
                  onChange={e => setNomeAzienda(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Partita IVA / P.IVA</label>
                <input
                  type="text"
                  placeholder="es. IT12345678901"
                  value={pIva}
                  onChange={e => setPIva(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Regione / Ubicazione</label>
                <input
                  type="text"
                  placeholder="es. Lombardia"
                  value={regione}
                  onChange={e => setRegione(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Indirizzo Sede / Impianto</label>
                <input
                  type="text"
                  placeholder="Via Industriale 15, Milano"
                  value={indirizzo}
                  onChange={e => setIndirizzo(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Autorizzazione Albo Gestori</label>
                <input
                  type="text"
                  placeholder="es. Albo MI/99812 Cat. 8"
                  value={albo}
                  onChange={e => setAlbo(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Telefono / Contatto</label>
                <input
                  type="text"
                  placeholder="+39 02 998877"
                  value={telefono}
                  onChange={e => setTelefono(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-sm transition shadow-md shadow-emerald-600/20"
            >
              Salva Impianto in Database PostgreSQL
            </button>
          </form>

          {/* Elenco Impianti */}
          <div>
            <h4 className="text-sm font-bold text-gray-900 dark:text-white mb-3">Impianti & Centri Censiti ({companies.length})</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {companies.map(c => (
                <div key={c.id} className="p-4 bg-gray-50 dark:bg-gray-900/40 rounded-xl border border-gray-200 dark:border-gray-800">
                  <div className="flex items-center justify-between">
                    <h5 className="font-bold text-sm text-gray-900 dark:text-white">{c.nome_azienda}</h5>
                    <span className="text-xs bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold px-2 py-0.5 rounded-full">
                      ★ {c.rating}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{c.indirizzo} ({c.regione})</p>
                  <p className="text-[11px] text-gray-400 mt-1 font-mono">{c.autorizzazione_albo}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Mappatura / Ubicazione */}
      {activeTab === 'mapping' && (
        <form onSubmit={handleCreateMapping} className="bg-gray-50 dark:bg-gray-900/60 p-6 rounded-2xl border border-gray-200 dark:border-gray-800">
          <h3 className="text-base font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <LinkIcon className="w-4 h-4 text-emerald-500" />
            Associa Materiale EER ↔ Impianto Autorizzato per lo Scarico/Riciclo
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Seleziona Materiale EER</label>
              <select
                value={selectedEERId}
                onChange={e => setSelectedEERId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm"
              >
                <option value="">-- Seleziona Codice EER --</option>
                {materials.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.codice} — {m.descrizione}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Seleziona Impianto di Riciclo / Scarico</label>
              <select
                value={selectedCompanyId}
                onChange={e => setSelectedCompanyId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm"
              >
                <option value="">-- Seleziona Impianto Autorizzato --</option>
                {companies.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.nome_azienda} ({c.regione})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="submit"
            className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-sm transition shadow-md shadow-emerald-600/20"
          >
            Registra Associazione in Database
          </button>
        </form>
      )}
    </div>
  );
}
