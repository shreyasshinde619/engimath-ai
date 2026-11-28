import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Returns a configured Nodemailer transporter dynamically,
 * allowing live updates to .env without requiring a server reboot.
 */
function getTransporter() {
  const smtpUser = (process.env.SMTP_USER || '').trim();
  const smtpPass = (process.env.SMTP_PASS || '').trim().replace(/\s+/g, ''); // Strip spaces in App Passwords
  const smtpHost = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const smtpPort = parseInt(process.env.SMTP_PORT || '465', 10);

  if (!smtpUser || !smtpPass) {
    return null;
  }

  // Optimize transport configuration for Gmail and general SMTP
  if (smtpHost.includes('gmail.com')) {
    return nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: smtpUser,
        pass: smtpPass
      }
    });
  }

  return nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: {
      user: smtpUser,
      pass: smtpPass
    }
  });
}

/**
 * Sends a 6-digit OTP code to the recipient email.
 * If SMTP credentials are configured, sends real email via SMTP.
 * Otherwise, falls back gracefully to console and returns simulated status.
 */
export async function sendOtpEmail(toEmail, otpCode, userName = 'Student') {
  const transporter = getTransporter();
  const emailFrom = process.env.EMAIL_FROM || process.env.SMTP_USER || '"EngiMath AI" <no-reply@engimath.ai>';

  if (!transporter) {
    console.log('\n=========================================');
    console.log(`[MAILER-DEV] SMTP not configured in .env. Simulating email:`);
    console.log(`To: ${toEmail} (${userName})`);
    console.log(`Subject: Your EngiMath AI Verification Code`);
    console.log(`OTP Code: ${otpCode}`);
    console.log(`Valid for: 10 minutes`);
    console.log('=========================================\n');
    return { success: true, simulated: true, otpCode };
  }

  const mailOptions = {
    from: emailFrom,
    to: toEmail,
    subject: `Your EngiMath AI Verification Code: ${otpCode}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h1 style="color: #4f46e5; margin: 0; font-size: 26px;">EngiMath AI</h1>
          <p style="color: #64748b; margin: 4px 0 0 0; font-size: 14px;">Engineering Mathematics AI Tutor</p>
        </div>
        <p style="color: #1e293b; font-size: 16px;">Hello <strong>${userName}</strong>,</p>
        <p style="color: #334155; line-height: 1.5; font-size: 15px;">Welcome to EngiMath AI! Use the following 6-digit one-time verification code to verify your college account:</p>
        <div style="background-color: #f1f5f9; text-align: center; padding: 20px; border-radius: 8px; margin: 24px 0; border: 1px dashed #cbd5e1;">
          <span style="font-size: 34px; font-weight: bold; letter-spacing: 8px; color: #312e81; font-family: 'Courier New', monospace;">${otpCode}</span>
        </div>
        <p style="color: #64748b; font-size: 14px;">This code is valid for <strong>10 minutes</strong>. If you did not create this account, please disregard this email.</p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
        <p style="text-align: center; color: #94a3b8; font-size: 12px; margin: 0;">EngiMath AI &bull; Empowering Engineering Students with Math Intelligence</p>
      </div>
    `
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log(`[MAILER] Real email successfully sent to ${toEmail}: ${info.messageId}`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error(`[MAILER-ERROR] Failed to send real email to ${toEmail}:`, error.message);
    console.log(`[MAILER-FALLBACK] OTP for ${toEmail}: ${otpCode}`);
    return { success: true, fallback: true, otpCode, error: error.message };
  }
}

