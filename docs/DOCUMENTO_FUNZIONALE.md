# Documento Funzionale di Progetto — EER RecyclePro

> **Versione**: 1.4 — Luglio 2026  
> **Destinazione**: Presentazione Cliente & Manuale Operativo Admin  
> **Oggetto**: Piattaforma SaaS per la Ricerca, Gestione e Censimento Codici EER (Elenco Europeo Rifiuti) ed Impianti Autorizzati di Riciclo / Smaltimento.

---

## 1. Visione & Punto Focale del Prodotto

**EER RecyclePro** è una piattaforma SaaS B2B italiana sviluppata per semplificare la gestione dei **Codici EER** (Elenco Europeo Rifiuti ex CER) per aziende di smaltimento, impianti di riciclo, trasportatori e produttori di rifiuti speciali.

### Il Problema del Mercato B2B
Le aziende che producono o gestiscono rifiuti speciali affrontano quotidianamente complessità normative (D.Lgs. 152/2006):
* *Quali sono le istruzioni esatte di smaltimento e deposito temporaneo per il codice EER X?*
* *Quali impianti di riciclo autorizzati dall'Albo Gestori Ambientali accettano questo materiale nella mia zona?*
* *Quali sono i costi medi di mercato per evitare sanzioni o sovrapprezzi?*

### La Soluzione EER RecyclePro
EER RecyclePro agisce come **motore di ricerca e hub informativo intelligente**: permette di cercare qualsiasi codice EER, consultare le normative e sbloccare istantaneamente la lista degli impianti autorizzati con relative autorizzazioni e contatti diretti.

---

## 2. Modello di Business & Monetizzazione (Come si Guadagna)

La piattaforma è progettata con un modello monetizzabile tramite **Stripe**:

```
 ┌─────────────────────────────────────────────────────────────┐
 │                    MODELLI DI RICAVO                        │
 ├─────────────────────────────────────────────────────────────┤
 │ 1. Sblocco Singola Scheda EER (€9.99 una tantum)           │
 │    - L'utente cerca un codice EER in modalità gratuita     │
 │    - Visualizza l'anteprima limitata                        │
 │    - Pagamento in-app immediato per sbloccare la scheda     │
 │                                                             │
 │ 2. Abbonamento Aziendale B2B (€49/mese - €490/anno)        │
 │    - Accesso illimitato a tutti i 1.000+ codici EER        │
 │    - Esportazione massiva in CSV/Excel                      │
 │    - Badge "Azienda Verificata Albo" per impianti partner   │
 │                                                             │
 │ 3. Lead Generation & Matchmaking Impianti                  │
 │    - Gli impianti di riciclo pagano una fee per apparire   │
 │      in cima alle ricerche degli utenti nella loro regione  │
 └─────────────────────────────────────────────────────────────┘
```

---

## 3. Architettura & Mansioni dell'Amministratore (Responsabilità Cliente)

L'applicazione si articola nelle seguenti sezioni operative, assegnando l'inserimento ed il popolamento dei dati al **Pannello Amministrativo**:

### 1. Pagina di Ricerca Principale (`/search`)
* **Barra di Ricerca Intelligente**: Ricerca istantanea per codice numerico (es. `16 02 13*`), parole chiave (es. "solventi", "batterie", "imballaggi") o categoria.
* **Filtro Rifiuti Pericolosi**: Toggle dedicato per filtrare i rifiuti contrassegnati da asterisco `*`.
* **Lista Risultati & Anteprima**: Schede sintetiche con stato di sblocco in tempo reale.

### 2. Scheda di Dettaglio EER (`EERDetail`)
* **Visualizzazione Differenziata**:
  * **Non Acquistato**: Dati ed elenco impianti di riciclo sono **offuscati (effetto blur)** con invito all'acquisto per €9.99.
  * **Acquistato / Sbloccato**: Accesso completo ed in tempo reale con badge **"Accesso Completo"**, contatti aziendali ed esportazione in CSV.
* **Modale Checkout In-App Differito**: Form Stripe integrato.

### 3. Operatività Admin — Popolamento Dati & Censimento Hub (Pannello CRUD)

> ⚠️ **IMPORTANTE PER IL CLIENTE**: Il popolamento dei materiali EER e degli hub di smaltimento/riciclo è a **totale carico dell'Amministratore del sistema (Cliente)** tramite l'interfaccia CRUD dedicata su database PostgreSQL.

#### Procedura Operativa Passo-Passo:

1. **Attivazione Ruolo Admin**:
   - Di default l'utente accede come `🏢 Utente` (il menu CRUD rimane nascosto).
   - Aprire il menu a tendina in alto a destra e selezionare il pulsante **`👑 Admin`**.

2. **Accesso al Pannello CRUD**:
   - Cliccare sul pulsante evidenziato in alto al centro della barra di navigazione: **`🛡️ Menu CRUD Censimento Hub`**.

3. **Passo A — Censimento Nuovo Materiale EER (`Tab Materiali & Codici EER`)**:
   - **Codice EER**: Inserire il codice numerico (es. `16 02 13*` o `15 01 02`).
   - **Categoria**: Inserire la categoria (es. *Solventi Organici*, *RAEE*, *Imballaggi*).
   - **Flag Pericoloso**: Spuntare l'asterisco `*` per i rifiuti pericolosi.
   - **Descrizione & Istruzioni**: Inserire la descrizione estesa, le istruzioni operative ed i costi medi di smaltimento (€/tonnellata).
   - Cliccare su **"Storicizza Materiale in Database PostgreSQL"**.
   - *Nota*: Il materiale viene salvato su DB ma **inizialmente ha 0 impianti associati**.

4. **Passo B — Censimento Nuovo Impianto / Hub di Riciclo (`Tab Centri & Impianti Riciclo`)**:
   - **Ragione Sociale**: Nome completo dell'azienda o del centro riciclo (es. *EcoRiciclo Italia SpA*).
   - **Dati Fiscali & Ubicazione**: Partita IVA, Regione di appartenenza ed Indirizzo dell'impianto di scarico.
   - **Iscrizione Albo Gestori**: Numero di autorizzazione Albo Gestori Ambientali (es. *MI/99182 Cat. 8*).
   - **Contatti Operativi**: Numero di telefono ed indirizzo email aziendale.
   - Cliccare su **"Salva Impianto in Database PostgreSQL"**.

5. **Passo C — Mappatura Materiale ↔ Impianto (`Tab Ubicazione & Mappatura`)**:
   - Selezionare il materiale EER censito dal menu a tendina.
   - Selezionare l'Impianto / Hub autorizzato allo scarico di quel materiale.
   - Cliccare su **"Registra Associazione in Database"**.

Una volta registrata l'associazione su PostgreSQL, la scheda del materiale nella ricerca pubblica **mostrerà solo ed esclusivamente gli Hub effettivamente censiti e collegati dall'Admin**.

---

## 4. Analisi dei Gap: Next Steps da Sviluppare

| Modulo | Descrizione | Priorità |
| :--- | :--- | :---: |
| **Geolocalizzazione GPS** | Calcolo automatico della distanza in KM tra la sede dell'utente e l'impianto di riciclo più vicino tramite Google Maps API. | 🔴 Alta |
| **Generatore FIR (Formulario)** | Modulo per compilare e scaricare direttamente in formato PDF il Formulario Identificazione Rifiuti pre-compilato. | 🟡 Media |
| **Richiesta Preventivo B2B** | Form integrato per inviare una richiesta di preventivo o prenotazione dello scarico direttamente all'email dell'impianto. | 🟡 Media |
| **Fatturazione Elettronica SDI** | Invio automatico della fattura SDI dopo ogni acquisto Stripe tramite integrazione con Aruba / FattureinCloud API. | 🟢 Bassa |

---

## 5. Guida alla Prova Live via Tailscale (Accesso Remoto senza Deploy)

Se desideri far provare l'applicazione al cliente **in tempo reale direttamente dal tuo PC**, puoi utilizzare **Tailscale**:

### 🌐 Opzione 1: Accesso via Rete Tailscale
Se il cliente fa parte del tuo Tailnet, può accedere inserendo l'IP del tuo PC:
* **URL**: `http://127.0.0.1:5173`

### 🚀 Opzione 2: Accesso Pubblico tramite Tailscale Funnel (Consigliata)
Tailscale permette di generare un link **HTTPS pubblico** gratuito accessibile da qualsiasi browser/smartphone nel mondo finché il tuo PC rimane acceso.

Per attivarlo, apri il terminale sul tuo PC ed esegui:
```bash
tailscale funnel 5173
```

**URL pubblico attivo:**
* 👉 **`https://app.example.local`**

Girando questo link al cliente, egli potrà provare l'applicazione, cambiare ruolo in `👑 Admin`, censire i materiali ed effettuare test di pagamento in-app su Stripe senza bisogno di alcun deploy cloud!

---

## 6. Hosting Cloud Definitivo (Gratuito)

Quando vorrai pubblicare l'applicazione online in modo permanente:
* **Render.com**: Hosting gratuito per il backend Express (Node 20), frontend React e database PostgreSQL.
* **Vercel + Neon.tech**: Deploy frontend istantaneo su Vercel con database PostgreSQL serverless su Neon/Supabase.

---

*Documento generato per EER RecyclePro — Tutti i diritti riservati.*
