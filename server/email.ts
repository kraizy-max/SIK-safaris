import nodemailer from 'nodemailer';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getResendConfig() {
  const apiKey = process.env.RESEND_API_KEY?.trim() || '';
  const from =
    process.env.SMTP_FROM?.trim() ||
    process.env.EMAIL_FROM?.trim() ||
    'SIK Safaris <onboarding@resend.dev>';
  return apiKey ? { apiKey, from } : null;
}

function isLikelyPlaceholderHost(value: string): boolean {
  const clean = value.trim().toLowerCase();
  if (!clean) return true;
  if (clean === 'host' || clean === 'smtp_host' || clean === 'your_smtp_host') return true;
  return !clean.includes('.');
}

function getSmtpConfig() {
  const user = process.env.SMTP_USER?.trim() || '';
  const pass = process.env.SMTP_PASS?.trim() || '';
  const rawHost = process.env.SMTP_HOST?.trim() || '';
  const inferredGmailHost = user.toLowerCase().endsWith('@gmail.com') ? 'smtp.gmail.com' : '';
  const host = isLikelyPlaceholderHost(rawHost) ? inferredGmailHost : rawHost;

  if (!user || !pass) {
    return null;
  }
  if (!host) {
    return {
      invalidHostError:
        `Invalid SMTP_HOST${rawHost ? ` ("${rawHost}")` : ''}. Set SMTP_HOST to a valid mail server such as smtp.gmail.com.`,
    };
  }

  const rawPort = Number(process.env.SMTP_PORT?.trim() || '');
  const port = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 465;
  const rawSecure = process.env.SMTP_SECURE?.trim().toLowerCase();
  const secure =
    rawSecure === 'true' ? true : rawSecure === 'false' ? false : port === 465;
  const from =
    process.env.SMTP_FROM?.trim() ||
    process.env.EMAIL_FROM?.trim() ||
    `SIK Safaris <${user}>`;

  return { host, port, secure, user, pass, from };
}

export function isEmailDeliveryConfigured(): boolean {
  const smtp = getSmtpConfig();
  return Boolean(getResendConfig() || (smtp && 'host' in smtp));
}

export async function sendSignupVerificationEmail(params: {
  toEmail: string;
  recipientName?: string;
  code: string;
}): Promise<{ provider: 'resend' | 'smtp' }> {
  const toEmail = params.toEmail.trim().toLowerCase();
  const safeName = escapeHtml(params.recipientName?.trim() || 'Traveler');
  const safeCode = escapeHtml(params.code.trim());

  const subject = `${params.code.trim()} is your SIK Safaris verification code`;
  const text = [
    `Hello ${params.recipientName?.trim() || 'Traveler'},`,
    '',
    `Your SIK Safaris email verification code is: ${params.code.trim()}`,
    '',
    'Enter this 6-digit code in the verification box on the Sign Up form to finish creating your account.',
    'This code expires in 15 minutes.',
    '',
    'If you did not request to create a SIK Safaris account, you can safely ignore this email.',
  ].join('\n');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f7f2; padding: 32px 16px; color: #181d17;">
      <div style="max-width: 480px; margin: 0 auto; background-color: #ffffff; border: 1px solid #dce3d9; border-radius: 16px; overflow: hidden;">
        <div style="background-color: #2b302a; padding: 20px 24px;">
          <p style="margin: 0; font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; color: #b8d8b0; font-weight: 700;">
            SIK Safaris
          </p>
          <h1 style="margin: 6px 0 0; font-size: 20px; line-height: 1.3; color: #ffffff; font-weight: 700;">
            Verify your email address
          </h1>
        </div>
        <div style="padding: 24px;">
          <p style="margin: 0 0 14px; font-size: 14px; line-height: 1.6; color: #2b302a;">
            Hello ${safeName},
          </p>
          <p style="margin: 0 0 18px; font-size: 14px; line-height: 1.6; color: #4c5849;">
            Enter the 6-digit verification code below in the box provided to confirm your email and create your SIK Safaris account:
          </p>
          <div style="margin: 0 0 18px; padding: 16px; text-align: center; background-color: #edf3eb; border: 1px solid #c7d8c2; border-radius: 12px;">
            <span style="font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace; font-size: 30px; font-weight: 800; letter-spacing: 0.28em; color: #1f3a1d;">
              ${safeCode}
            </span>
          </div>
          <p style="margin: 0 0 10px; font-size: 12px; line-height: 1.5; color: #5a6657;">
            This verification code expires in <strong>15 minutes</strong>.
          </p>
          <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #6b7768;">
            If you did not try to create an account with SIK Safaris, you can ignore this message.
          </p>
        </div>
      </div>
    </div>
  `.trim();

  const resend = getResendConfig();
  let resendErrorDetail = '';
  if (resend) {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resend.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: resend.from,
          to: [toEmail],
          subject,
          html,
          text,
        }),
      });
      if (response.ok) {
        return { provider: 'resend' };
      }

      const rawText = await response.text().catch(() => '');
      let parsedMsg = '';
      try {
        const parsed = JSON.parse(rawText) as { message?: unknown };
        if (typeof parsed?.message === 'string' && parsed.message.trim()) {
          parsedMsg = parsed.message.trim();
        }
      } catch {
        parsedMsg = rawText.slice(0, 160).trim();
      }

      if (response.status === 401 || /api key is invalid/i.test(parsedMsg)) {
        resendErrorDetail =
          'RESEND_API_KEY is invalid or expired.';
      } else if (
        response.status === 403 &&
        /only send testing emails|verify a domain/i.test(parsedMsg)
      ) {
        resendErrorDetail =
          'Resend sandbox sender (onboarding@resend.dev) can only send to your own Resend email until a domain is verified.';
      } else {
        resendErrorDetail = parsedMsg
          ? `Resend rejected delivery (${response.status}): ${parsedMsg}`
          : `Resend rejected delivery (${response.status}).`;
      }
    } catch (err) {
      resendErrorDetail =
        err instanceof Error && err.message
          ? `Could not reach Resend: ${err.message}`
          : 'Could not reach Resend.';
    }
  }

  const smtp = getSmtpConfig();
  let smtpErrorDetail = '';
  if (smtp && 'invalidHostError' in smtp && smtp.invalidHostError) {
    smtpErrorDetail = smtp.invalidHostError;
  } else if (smtp && 'host' in smtp) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure,
        auth: {
          user: smtp.user,
          pass: smtp.pass,
        },
      });
      await transporter.sendMail({
        from: smtp.from,
        to: toEmail,
        subject,
        text,
        html,
      });
      return { provider: 'smtp' };
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : 'SMTP delivery failed.';
      if (/EAI_AGAIN|ENOTFOUND/i.test(rawMsg)) {
        smtpErrorDetail = `SMTP server "${smtp.host}" could not be reached. Check SMTP_HOST (e.g. smtp.gmail.com).`;
      } else if (/EAUTH|535|Username and Password not accepted|Invalid login/i.test(rawMsg)) {
        smtpErrorDetail =
          'SMTP username or password was rejected (Gmail requires an App Password in SMTP_PASS).';
      } else {
        smtpErrorDetail = `SMTP error: ${rawMsg}`;
      }
    }
  }

  const details = [resendErrorDetail, smtpErrorDetail].filter(Boolean);
  if (details.length > 0) {
    throw new Error(
      `${details.join(' ')} Update your email secrets (valid RESEND_API_KEY starting with "re_", or valid SMTP_HOST/SMTP_USER/SMTP_PASS), or click Continue with Google above to sign up immediately.`
    );
  }

  throw new Error('EMAIL_DELIVERY_NOT_CONFIGURED');
}

export async function sendTripPostedNotificationEmail(params: {
  toEmails: string[];
  tripTitle: string;
  tripTypeLabel: string;
  destination: string;
  country?: string;
  scheduleLabel?: string;
  priceLabel?: string;
  organizerName?: string;
  summary?: string;
}): Promise<{ sentCount: number; provider?: 'resend' | 'smtp' }> {
  const recipients = Array.from(
    new Set(
      params.toEmails
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e.includes('@') && e.includes('.'))
    )
  ).slice(0, 100);

  if (recipients.length === 0) {
    return { sentCount: 0 };
  }

  const resend = getResendConfig();
  const smtp = getSmtpConfig();
  const hasSmtp = Boolean(smtp && 'host' in smtp);
  if (!resend && !hasSmtp) {
    return { sentCount: 0 };
  }

  const safeTitle = escapeHtml(params.tripTitle);
  const safeType = escapeHtml(params.tripTypeLabel);
  const safeLocation = escapeHtml(
    params.country ? `${params.destination}, ${params.country}` : params.destination
  );
  const safeOrganizer = escapeHtml(params.organizerName || 'SIK Safaris');
  const safeSchedule = escapeHtml(params.scheduleLabel || 'Open Dates');
  const safePrice = escapeHtml(params.priceLabel || 'See full pricing on SIK Safaris');
  const safeSummary = escapeHtml(
    params.summary || 'Explore full trip details, itinerary, and instant booking on SIK Safaris.'
  );

  const subject = `New ${params.tripTypeLabel}: ${params.tripTitle} (${params.destination})`;
  const text = [
    `New ${params.tripTypeLabel} posted on SIK Safaris!`,
    '',
    `Trip: ${params.tripTitle}`,
    `Destination: ${params.country ? `${params.destination}, ${params.country}` : params.destination}`,
    `Hosted by: ${params.organizerName || 'SIK Safaris'}`,
    `Dates / Season: ${params.scheduleLabel || 'Open Dates'}`,
    `Rate: ${params.priceLabel || 'See full pricing on SIK Safaris'}`,
    '',
    params.summary || '',
    '',
    'Open SIK Safaris and visit Beach Trips or Announcements to view details and reserve your spot.',
  ]
    .filter(Boolean)
    .join('\n');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f7f2; padding: 32px 16px; color: #181d17;">
      <div style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border: 1px solid #dce3d9; border-radius: 16px; overflow: hidden;">
        <div style="background-color: #2b302a; padding: 20px 24px;">
          <p style="margin: 0; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #b8d8b0; font-weight: 700;">
            SIK Safaris · ${safeType}
          </p>
          <h1 style="margin: 6px 0 0; font-size: 20px; line-height: 1.3; color: #ffffff; font-weight: 700;">
            ${safeTitle}
          </h1>
        </div>
        <div style="padding: 24px;">
          <p style="margin: 0 0 12px; font-size: 14px; color: #2b302a;">
            <strong>Destination:</strong> ${safeLocation}
          </p>
          <p style="margin: 0 0 12px; font-size: 14px; color: #2b302a;">
            <strong>Hosted by:</strong> ${safeOrganizer} &middot; <strong>Dates:</strong> ${safeSchedule}
          </p>
          <p style="margin: 0 0 16px; font-size: 14px; color: #1f3a1d; font-weight: 700;">
            ${safePrice}
          </p>
          <p style="margin: 0 0 18px; font-size: 13px; line-height: 1.6; color: #4c5849;">
            ${safeSummary}
          </p>
          <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #5a6657;">
            Open the SIK Safaris website to view full trip details on the Beach Trips page and book your spot.
          </p>
        </div>
      </div>
    </div>
  `.trim();

  let sentCount = 0;

  if (resend) {
    for (let i = 0; i < recipients.length; i += 40) {
      const batch = recipients.slice(i, i + 40);
      try {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resend.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: resend.from,
            to: batch,
            subject,
            html,
            text,
          }),
        });
        if (response.ok) {
          sentCount += batch.length;
        }
      } catch {
        // Non-blocking notification failure should not block trip creation
      }
    }
    if (sentCount > 0) {
      return { sentCount, provider: 'resend' };
    }
  }

  if (smtp && 'host' in smtp) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure,
        auth: {
          user: smtp.user,
          pass: smtp.pass,
        },
      });
      for (const recipient of recipients) {
        try {
          await transporter.sendMail({
            from: smtp.from,
            to: recipient,
            subject,
            text,
            html,
          });
          sentCount += 1;
        } catch {
          // Continue notifying remaining clients
        }
      }
      if (sentCount > 0) {
        return { sentCount, provider: 'smtp' };
      }
    } catch {
      // Ignore SMTP transport errors for background trip alerts
    }
  }

  return { sentCount };
}
