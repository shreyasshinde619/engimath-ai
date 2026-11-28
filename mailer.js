import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

let transporter = null;

const smtpUser = process.env.SMTP_USER || '';
const smtpPass = process.env.SMTP_PASS || '';
const smtpHost = process.env.SMTP_HOST || 'smtp.gmail.com';
const smtpPort = parseInt(process.env.SMTP_PORT || '587', 10);
const emailFrom = process.env.EMAIL_FROM || '"EngiMath AI" <no-reply@engimath.ai>';

if (smtpUser && smtpPass) {
  transporter = nodemailer.createTransport({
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
 * Falls back gracefully to console.log if SMTP credentials are not configured.
 */
export async function sendOtpEmail(toEmail, otpCode, userName = 'Student') {
  if (!transporter) {
    console.log('\n=========================================');
    console.log(`[MAILER-DEV] SMTP not configured. Simulating email:`);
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
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h2 style="color: #4f46e5; text-align: center;">EngiMath AI Tutor</h2>
        <p>Hello <strong>${userName}</strong>,</p>
        <p>Thank you for registering with EngiMath AI. Use the 6-digit verification code below to verify your account:</p>
        <div style="background-color: #f3f4f6; text-align: center; padding: 16px; border-radius: 6px; margin: 24px 0;">
          <span style="font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #1e1b4b;">${otpCode}</span>
        </div>
        <p style="color: #64748b; font-size: 14px;">This code will expire in 10 minutes. If you did not request this, please ignore this email.</p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
        <p style="text-align: center; color: #94a3b8; font-size: 12px;">EngiMath AI • Empowering Engineering Students with Math Intelligence</p>
      </div>
    `
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log(`[MAILER] OTP sent to ${toEmail}: ${info.messageId}`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error(`[MAILER-ERROR] Failed to send email to ${toEmail}:`, error.message);
    // Fall back to console log so development/testing is not blocked
    console.log(`[MAILER-FALLBACK] OTP for ${toEmail}: ${otpCode}`);
    return { success: true, fallback: true, otpCode };
  }
}
