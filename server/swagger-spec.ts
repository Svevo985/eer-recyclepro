// ============================================================
// OpenAPI 3.0 Specification — EER RecyclePro API
// ============================================================

const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'EER RecyclePro API',
    version: '1.0.0',
    description:
      'API per la piattaforma EER RecyclePro — Ricerca codici EER (Elenco Europeo dei Rifiuti), smaltimento materiali speciali, gestione utenti e acquisti.\n\n' +
      '**Per testare le API:** usa gli endpoint Swagger UI all\'indirizzo `/api-docs`.\n\n' +
      '**Autenticazione:** molti endpoint richiedono un JWT Bearer token in header `Authorization`.',
    contact: { name: 'EER RecyclePro Support' },
    license: { name: 'Proprietary' },
  },
  servers: [
    { url: 'http://localhost:3000', description: 'Server locale (sviluppo)' },
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Inserisci il token JWT ricevuto dal login',
      },
    },
    schemas: {
      User: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string' },
          email: { type: 'string', format: 'email' },
          is_premium: { type: 'boolean' },
          created_at: { type: 'string', format: 'date-time' },
        },
      },
      EERCode: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          codice: { type: 'string', example: '16 02 13*' },
          descrizione: { type: 'string' },
          pericoloso: { type: 'integer', enum: [0, 1] },
          categoria: { type: 'string' },
          istruzioni_smaltimento: { type: 'string' },
          normativa_riferimento: { type: 'string' },
          note_deposito_temporaneo: { type: 'string' },
          costi_medio_smaltimento: { type: 'string' },
          last_verified: { type: 'string', format: 'date' },
        },
      },
      Company: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          nome_azienda: { type: 'string' },
          regione: { type: 'string' },
          province_servite: { type: 'string' },
          autorizzazione_albo: { type: 'string' },
          indirizzo: { type: 'string' },
          telefono: { type: 'string' },
          email: { type: 'string', format: 'email' },
          sito_web: { type: 'string', format: 'uri' },
          rating: { type: 'number' },
        },
      },
      Purchase: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          user_id: { type: 'string' },
          eer_id: { type: 'string' },
          amount: { type: 'number' },
          status: { type: 'string', enum: ['completed', 'pending', 'failed'] },
          created_at: { type: 'string', format: 'date-time' },
        },
      },
      Search: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          user_id: { type: 'string' },
          query: { type: 'string' },
          created_at: { type: 'string', format: 'date-time' },
        },
      },
      SuccessResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: { type: 'object' },
          count: { type: 'integer' },
        },
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: { type: 'string', example: 'Errore descrittivo' },
        },
      },
    },
    tags: [
      { name: 'Health', description: 'Health check del server' },
      { name: 'EER Codes', description: 'Operazioni sui codici EER' },
      { name: 'Companies', description: 'Operazioni sulle aziende di smaltimento' },
      { name: 'Auth', description: 'Registrazione e autenticazione' },
      { name: 'Purchases', description: 'Gestione acquisti (richiede auth)' },
      { name: 'User', description: 'Profilo utente (richiede auth)' },
      { name: 'Searches', description: 'Ricerche recenti (richiede auth)' },
      { name: 'GDPR', description: 'Export e cancellazione dati (richiede auth)' },
      { name: 'Monitoring', description: 'Monitoraggio e allert (richiede auth)' },
    ],
  },
  paths: {
    '/api/health': {
      get: {
        tags: ['Health'],
        summary: 'Health check del server',
        security: [],
        responses: {
          200: {
            description: 'Server OK',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string', example: 'ok' },
                    uptime: { type: 'number' },
                    timestamp: { type: 'string', format: 'date-time' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/eer': {
      get: {
        tags: ['EER Codes'],
        summary: 'Lista tutti i codici EER',
        security: [],
        responses: {
          200: {
            description: 'Lista codici EER',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: { type: 'array', items: { $ref: '#/components/schemas/EERCode' } },
                    count: { type: 'integer' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/eer/{codice}': {
      get: {
        tags: ['EER Codes'],
        summary: 'Dettaglio singolo codice EER',
        security: [],
        parameters: [
          { name: 'codice', in: 'path', required: true, schema: { type: 'string', example: '16 02 13*' } },
        ],
        responses: {
          200: {
            description: 'Dettaglio EER',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    data: { $ref: '#/components/schemas/EERCode' },
                  },
                },
              },
            },
          },
          400: { description: 'Codice non valido', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          404: { description: 'Codice non trovato', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },
    '/api/eer/search': {
      get: {
        tags: ['EER Codes'],
        summary: 'Ricerca codici EER (richiede auth)',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'q', in: 'query', required: true, schema: { type: 'string', minLength: 1, maxLength: 100, example: 'amianto' } },
          { name: 'pericoloso', in: 'query', schema: { type: 'boolean', example: true } },
        ],
        responses: {
          200: {
            description: 'Risultati della ricerca',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    data: { type: 'array', items: { $ref: '#/components/schemas/EERCode' } },
                    count: { type: 'integer' },
                  },
                },
              },
            },
          },
          400: { description: 'Query non valida' },
          429: { description: 'Troppe richieste' },
        },
      },
    },
    '/api/eer/{codice}/companies': {
      get: {
        tags: ['Companies'],
        summary: 'Aziende autorizzate per un codice EER',
        security: [],
        parameters: [
          { name: 'codice', in: 'path', required: true, schema: { type: 'string', example: '16 02 13*' } },
        ],
        responses: {
          200: {
            description: 'Liste aziende per EER',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    data: { type: 'array', items: { $ref: '#/components/schemas/Company' } },
                    count: { type: 'integer' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/companies': {
      get: {
        tags: ['Companies'],
        summary: 'Lista tutte le aziende di smaltimento',
        security: [],
        responses: {
          200: {
            description: 'Lista aziende',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    data: { type: 'array', items: { $ref: '#/components/schemas/Company' } },
                    count: { type: 'integer' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/companies/{id}': {
      get: {
        tags: ['Companies'],
        summary: 'Dettaglio singola azienda',
        security: [],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: { description: 'Dettaglio azienda' },
          400: { description: 'ID non valido' },
          404: { description: 'Azienda non trovata' },
        },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Registra un nuovo utente',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string', minLength: 2, maxLength: 100, example: 'Mario Rossi' },
                  email: { type: 'string', format: 'email', example: 'mario@azienda.it' },
                  password: { type: 'string', minLength: 8, maxLength: 128, example: 'M@rio12345' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Registrazione riuscita' },
          400: { description: 'Validazione fallita' },
          409: { description: 'Email già registrata' },
          429: { description: 'Troppe richieste' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login utente',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email', example: 'mario@azienda.it' },
                  password: { type: 'string', example: 'M@rio12345' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Login riuscito' },
          400: { description: 'Validazione fallita' },
          401: { description: 'Credenziali errate' },
          423: { description: 'Account bloccato' },
          429: { description: 'Troppe richieste' },
        },
      },
    },
    '/api/purchases': {
      post: {
        tags: ['Purchases'],
        summary: 'Crea un nuovo acquisto (sblocca codice EER)',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['eer_id'],
                properties: { eer_id: { type: 'string', example: 'eer-004' } },
              },
            },
          },
        },
        responses: {
          201: { description: 'Acquisto completato' },
          400: { description: 'Errore o già acquistato' },
          401: { description: 'Non autenticato' },
          404: { description: 'EER non trovato' },
        },
      },
    },
    '/api/me': {
      get: {
        tags: ['User'],
        summary: 'Ottieni profilo utente corrente',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Profilo utente' },
          401: { description: 'Non autenticato' },
        },
      },
    },
    '/api/me/purchases': {
      get: {
        tags: ['User'],
        summary: 'Ottieni storico acquisti utente',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Lista acquisti' },
        },
      },
    },
    '/api/me/export': {
      get: {
        tags: ['GDPR'],
        summary: 'Esporta tutti i dati utente (GDPR)',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Dati utente esportati' },
          401: { description: 'Non autenticato' },
          404: { description: 'Utente non trovato' },
        },
      },
    },
    '/api/me/account': {
      delete: {
        tags: ['GDPR'],
        summary: 'Elimina l\'account utente (GDPR)',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Account eliminato' },
          401: { description: 'Non autenticato' },
          404: { description: 'Utente non trovato' },
        },
      },
    },
    '/api/searches': {
      get: {
        tags: ['Searches'],
        summary: 'Ottieni ricerche recenti',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Liste ricerche' },
        },
      },
      post: {
        tags: ['Searches'],
        summary: 'Aggiungi ricerca recente',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['query'],
                properties: {
                  query: { type: 'string', minLength: 2, maxLength: 200, example: 'amianto' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Ricerca salvata' },
          400: { description: 'Query non valida' },
        },
      },
      delete: {
        tags: ['Searches'],
        summary: 'Cancella tutte le ricerche recenti',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Ricerche cancellate' },
          401: { description: 'Non autenticato' },
        },
      },
    },
    '/api/monitoring/stats': {
      get: {
        tags: ['Monitoring'],
        summary: 'Ottieni statistiche di monitoraggio in tempo reale',
        security: [],
        responses: {
          200: {
            description: 'Statistiche di monitoraggio',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    enabled: { type: 'boolean' },
                    metrics: {
                      type: 'object',
                      properties: {
                        requests_in_window: { type: 'integer' },
                        errors_in_window: { type: 'integer' },
                        rpm: { type: 'integer' },
                        avg_response_ms: { type: 'integer' },
                        error_rate_percent: { type: 'integer' },
                      },
                    },
                    top_ips: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          ip: { type: 'string' },
                          requests: { type: 'integer' },
                        },
                      },
                    },
                    thresholds: {
                      type: 'object',
                      properties: {
                        alert_rpm: { type: 'integer' },
                        max_avg_response_ms: { type: 'integer' },
                        suspicious_ip_threshold: { type: 'integer' },
                      },
                    },
                    smtp: {
                      type: 'object',
                      properties: {
                        configured: { type: 'boolean' },
                        recipient: { type: 'string' },
                        status: { type: 'string' },
                      },
                    },
                    uptime_seconds: { type: 'integer' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/monitoring/check': {
      post: {
        tags: ['Monitoring'],
        summary: 'Esegue manualmente un check di monitoraggio',
        security: [],
        responses: {
          200: { description: 'Check eseguito' },
        },
      },
    },
    '/api/monitoring/thresholds': {
      put: {
        tags: ['Monitoring'],
        summary: 'Visualizza soglie di allerta (config via ENV)',
        security: [],
        responses: {
          200: { description: 'Soglie configurate' },
        },
      },
    },
  },
};

export default swaggerSpec;
