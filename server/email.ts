// ============================================================
// Email Notification Module — Resend API integration
// ============================================================

import { Resend } from 'resend';

// ============================================================
// Configuration
// ============================================================

const RESEND_API_KEY = process.env.RESEND_API_KEY || '';
const RESEND_FROM = process.env.RESEND_FROM || 'EER RecyclePro <noreply@resend.dev>';
const ALERT_RECIPIENT = 'admin@example.com';

// ============================================================
// Resend client (singleton)
// ============================================================

let resendClient: Resend | null = null;

function getResendClient(): Resend | null {
  if (resendClient) return resendClient;

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error('❌ RESEND_API_KEY not set — email notifications disabled');
    return null;
  }

  try {
    resendClient = new Resend(apiKey);
    console.log('✅ Resend client initialized — email notifications enabled');
    return resendClient;
  } catch (err: any) {
    console.error('❌ Failed to initialize Resend:', err.message);
    return null;
  }
}

// ============================================================
// Email templates
// ============================================================

/**
 * Build a professional HTML email template.
 */
function buildEmailTemplate(
  title: string,
  message: string,
  type: 'info' | 'success' | 'warning' | 'error' = 'info'
): string {
  const colors = {
    info: { gradient: 'linear-gradient(135deg, #0f6cba, #0b4f8a)', icon: '📊' },
    success: { gradient: 'linear-gradient(135deg, #0f9d58, #0b8043)', icon: '✅' },
    warning: { gradient: 'linear-gradient(135deg, #f5a623, #d4891a)', icon: '⚠️' },
    error: { gradient: 'linear-gradient(135deg, #d93025, #b5251d)', icon: '🚨' },
  };

  const theme = colors[type];

  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: ${theme.gradient}; color: #fff; padding: 28px 24px; border-radius: 12px 12px 0 0;">
        <h1 style="margin: 0; font-size: 22px; font-weight: 700;">
          ${theme.icon} EER RecyclePro
        </h1>
        <h2 style="margin: 8px 0 0; font-size: 18px; font-weight: 600;">
          ${title}
        </h2>
        <p style="margin: 8px 0 0; opacity: 0.7; font-size: 13px;">
          ${new Date().toLocaleString('it-IT')}
        </p>
      </div>
      <div style="background: #f8f9fa; padding: 24px; border-radius: 0 0 12px 12px; border: 1px solid #dee2e6;">
        <div style="white-space: pre-wrap; font-size: 14px; line-height: 1.7; color: #333;">
          ${message}
        </div>
      </div>
      <div style="text-align: center; padding: 16px; font-size: 12px; color: #6c757d;">
        <p>Notifica automatica da EER RecyclePro.</p>
        <p>Non rispondere a questa email.</p>
      </div>
    </div>
  `;
}

/**
 * Build an alert-style HTML email (for monitoring/system alerts).
 */
function buildAlertTemplate(
  title: string,
  message: string,
  severity: 'info' | 'warning' | 'critical' = 'info'
): string {
  const borderColors = {
    info: '#0f6cba',
    warning: '#f5a623',
    critical: '#d93025',
  };

  const border = borderColors[severity];

  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: linear-gradient(135deg, #1a1a2e, #16213e); color: #fff; padding: 28px 24px; border-radius: 12px 12px 0 0; border-top: 4px solid ${border};">
        <h1 style="margin: 0; font-size: 22px; font-weight: 700;">
          📊 EER RecyclePro — ${severity === 'critical' ? '🚨 ALERT' : severity === 'warning' ? '⚠️ WARNING' : 'ℹ️ INFO'}
        </h1>
        <p style="margin: 8px 0 0; opacity: 0.7; font-size: 13px;">
          ${new Date().toLocaleString('it-IT')}
        </p>
      </div>
      <div style="background: #f8f9fa; padding: 24px; border-radius: 0 0 12px 12px; border: 1px solid #dee2e6;">
        <h2 style="margin: 0 0 16px; font-size: 18px; color: ${border};">${title}</h2>
        <div style="white-space: pre-wrap; font-size: 14px; line-height: 1.7; color: #333; font-family: 'SF Mono', 'Fira Code', monospace;">
          ${message}
        </div>
      </div>
      <div style="text-align: center; padding: 16px; font-size: 12px; color: #6c757d;">
        <p>Notifica automatica dal sistema di monitoraggio di EER RecyclePro.</p>
        <p>Non rispondere a questa email.</p>
      </div>
    </div>
  `;
}

// ============================================================
// Email sending functions
// ============================================================

interface EmailOptions {
  to: string | string[];
  subject: string;
  title: string;
  message: string;
  type?: 'info' | 'success' | 'warning' | 'error';
  isAlert?: boolean;
}

/**
 * Send an email via Resend API.
 * Returns true on success, false on failure.
 */
async function sendEmail(options: EmailOptions): Promise<boolean> {
  const { to, subject, title, message, type = 'info', isAlert = false } = options;

  const client = getResendClient();
  if (!client) {
    console.log(`📧 [Resend disabled] Would send: ${subject}`);
    return false;
  }

  try {
    const html = isAlert
      ? buildAlertTemplate(title, message, type as 'info' | 'warning' | 'critical')
      : buildEmailTemplate(title, message, type);

    const result = await client.emails.send({
      from: RESEND_FROM,
      to: Array.isArray(to) ? to : [to],
      subject: `[EER RecyclePro] ${subject}`,
      html,
    });

    if (result.error) {
      console.error(`❌ Resend send failed: ${result.error.message || result.error}`);
      return false;
    }

    console.log(`✅ Email sent — "${subject}" → ${Array.isArray(to) ? to.join(', ') : to} (id: ${result.data?.id})`);
    return true;
  } catch (err: any) {
    console.error(`❌ Failed to send email via Resend: ${err.message}`);
    return false;
  }
}

/**
 * Send a welcome email to a new user.
 */
async function sendWelcomeEmail(to: string, userName: string): Promise<boolean> {
  return sendEmail({
    to,
    subject: 'Benvenuto su EER RecyclePro!',
    title: 'Benvenuto su EER RecyclePro!',
    message: `Ciao ${userName},\n\nGrazie per esserti registrato su EER RecyclePro.\n\nPuoi iniziare a cercare codici EER e sbloccare schede tecniche complete.\n\nBuon lavoro!\n\n— Il team di EER RecyclePro`,
    type: 'success',
  });
}

/**
 * Send a password reset email.
 */
async function sendPasswordResetEmail(to: string, userName: string, resetLink: string): Promise<boolean> {
  return sendEmail({
    to,
    subject: 'Reset della password — EER RecyclePro',
    title: 'Reset della password',
    message: `Ciao ${userName},\n\nHai richiesto il reset della password.\n\nClicca sul link seguente per impostare una nuova password:\n${resetLink}\n\nIl link scade tra 1 ora.\nSe non hai richiesto tu questo, ignora questa email.\n\n— Il team di EER RecyclePro`,
    type: 'warning',
  });
}

/**
 * Send a purchase confirmation email.
 */
async function sendPurchaseConfirmationEmail(
  to: string,
  userName: string,
  eerCode: string,
  amount: number,
  purchaseId: string
): Promise<boolean> {
  return sendEmail({
    to,
    subject: `Acquisto completato — Codice EER ${eerCode}`,
    title: 'Acquisto Completato!',
    message: `Ciao ${userName},\n\nIl tuo acquisto è stato completato con successo.\n\n📋 Dettagli:\n  Codice EER: ${eerCode}\n  Importo: €${amount.toFixed(2)}\n  ID Acquisto: ${purchaseId}\n\nPuoi visualizzare la scheda tecnica completa nella tua Dashboard.\n\n— Il team di EER RecyclePro`,
    type: 'success',
  });
}

/**
 * Send a monitoring alert email.
 */
async function sendMonitoringAlert(
  title: string,
  message: string,
  severity: 'info' | 'warning' | 'critical' = 'info'
): Promise<boolean> {
  return sendEmail({
    to: ALERT_RECIPIENT,
    subject: `Alert: ${title}`,
    title,
    message,
    type: severity === 'critical' ? 'error' : severity === 'warning' ? 'warning' : 'info',
    isAlert: true,
  });
}

/**
 * Send a test email to verify configuration.
 */
async function sendTestEmail(to?: string): Promise<boolean> {
  const recipient = to || ALERT_RECIPIENT;
  return sendEmail({
    to: recipient,
    subject: 'Test — Notifica da EER RecyclePro',
    title: '📧 Email di Test',
    message: `Questa è una email di test inviata da EER RecyclePro.\n\nSe hai ricevuto questa email, significa che la configurazione di Resend è corretta e funzionante.\n\nTimestamp: ${new Date().toISOString()}\nDestinatario: ${recipient}\n\n— Il team di EER RecyclePro`,
    type: 'success',
  });
}

// ============================================================
// Export
// ============================================================

export {
  RESEND_API_KEY,
  RESEND_FROM,
  ALERT_RECIPIENT,
  getResendClient,
  sendEmail,
  sendWelcomeEmail,
  sendPasswordResetEmail,
  sendPurchaseConfirmationEmail,
  sendMonitoringAlert,
  sendTestEmail,
  buildEmailTemplate,
  buildAlertTemplate,
};
