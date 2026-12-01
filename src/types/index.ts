// ============================================================
// TIPI DI DATO - EER RecyclePro
// ============================================================

export interface User {
  id: string;
  email: string;
  name: string;
  password_hash?: string;
  role?: 'admin' | 'company' | 'user';
  company_name?: string;
  created_at: string;
}

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  loading: boolean;
}

export interface EERCode {
  id: string;
  codice: string;          // es. "16 02 13*"
  descrizione: string;
  pericoloso: boolean;
  categoria: string;
  istruzioni_smaltimento: string;
  normativa_riferimento: string;
  note_deposito_temporaneo: string;
  costi_medio_smaltimento: string;
  search_count: number;     // per cache hit tracking
}

export interface EERPreview {
  id: string;
  codice: string;
  descrizione: string;
  pericoloso: boolean;
  categoria: string;
  unlocked: boolean;        // true se l'utente ha acquistato
}

export interface DisposalCompany {
  id: string;
  nome_azienda: string;
  regione: string;
  province_servite: string[];
  autorizzazione_albo: string;
  indirizzo: string;
  telefono: string;
  email: string;
  sito_web: string;
  rating: number;
  distanza_km?: number;
}

export interface Purchase {
  id: string;
  user_id: string;
  eer_code_id: string;
  stripe_payment_id: string;
  status: 'completed' | 'pending' | 'failed';
  data_acquisto: string;
  amount: number;
  eer_codice: string;
}

export interface CheckoutSession {
  session_id: string;
  url: string;
  eer_code_id: string;
  amount: number;
}

export interface PaymentIntent {
  client_secret: string;
  payment_intent_id: string;
  amount: number;
  eer_code_id: string;
}

export interface SearchResult {
  eer: EERPreview;
  companies: DisposalCompany[];
}
