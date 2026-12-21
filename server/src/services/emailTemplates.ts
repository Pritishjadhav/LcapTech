function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildPasswordResetOtpEmail(params: {
  recipientName: string;
  otp: string;
  expiryMinutes: number;
  portalLabel: string;
}) {
  const year = new Date().getFullYear();
  const safeName = escapeHtml(params.recipientName || 'Team Member');
  const safePortal = escapeHtml(params.portalLabel);
  const safeOtp = escapeHtml(params.otp);
  const mins = params.expiryMinutes;

  const subject = `LCAPTECH ${params.portalLabel} — Password Reset Verification Code`;

  const text = [
    `LCAPTECH Enterprise Portal — Password Reset Verification`,
    ``,
    `Hello ${params.recipientName || 'Team Member'},`,
    ``,
    `We received a request to reset the password for your LCAPTECH ${params.portalLabel} account.`,
    ``,
    `Your 6-digit verification code (OTP): ${params.otp}`,
    `This code is valid for ${mins} minute${mins === 1 ? '' : 's'}.`,
    ``,
    `Security Notice:`,
    `- Never share this verification code with anyone, including LCAPTECH staff.`,
    `- If you did not request a password reset, you can safely ignore this email.`,
    ``,
    `© ${year} LCAPTECH. All rights reserved.`,
  ].join('\n');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F8FAFC;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0F172A;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F8FAFC;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;box-shadow:0 10px 30px -18px rgba(15,23,42,0.12);">
          <tr>
            <td style="padding:24px 28px;background-color:#EFF6FF;border-bottom:1px solid #DBEAFE;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td>
                    <span style="display:inline-block;font-size:18px;font-weight:800;letter-spacing:-0.02em;color:#0F172A;">LCAP<span style="color:#1D4ED8;">TECH</span></span>
                    <span style="display:inline-block;margin-left:8px;padding:3px 9px;border-radius:9999px;background-color:#FFFFFF;border:1px solid #BFDBFE;font-size:11px;font-weight:600;color:#1D4ED8;">${safePortal}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 8px;font-size:20px;font-weight:700;color:#0F172A;line-height:1.3;">Password Reset Verification</h1>
              <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#475569;">
                Hello ${safeName}, we received a request to reset the password for your LCAPTECH ${safePortal} account. Use the verification code below to continue.
              </p>

              <div style="margin:22px 0;padding:20px;border-radius:14px;background-color:#F8FAFC;border:1px solid #DBEAFE;text-align:center;">
                <p style="margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#1D4ED8;">One-Time Verification Code</p>
                <div style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:32px;font-weight:800;letter-spacing:0.28em;color:#0F172A;padding-left:0.28em;">
                  ${safeOtp}
                </div>
                <p style="margin:10px 0 0;font-size:12.5px;font-weight:600;color:#475569;">
                  Valid for ${mins} minute${mins === 1 ? '' : 's'}
                </p>
              </div>

              <div style="padding:14px 16px;border-radius:12px;background-color:#EFF6FF;border:1px solid #DBEAFE;margin-bottom:18px;">
                <p style="margin:0 0 6px;font-size:12.5px;font-weight:700;color:#1E40AF;">Security Instructions</p>
                <ul style="margin:0;padding-left:18px;font-size:12.5px;line-height:1.6;color:#334155;">
                  <li>Never share this OTP with anyone, including LCAPTECH administrators or support staff.</li>
                  <li>This code expires automatically after ${mins} minute${mins === 1 ? '' : 's'} and can only be used once.</li>
                </ul>
              </div>

              <p style="margin:0;font-size:12.5px;line-height:1.6;color:#64748B;">
                If you did not request a password reset, please ignore this email. Your account remains secure and no changes have been made.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;background-color:#F8FAFC;border-top:1px solid #E2E8F0;text-align:center;">
              <p style="margin:0;font-size:11.5px;color:#64748B;">
                &copy; ${year} LCAPTECH. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, html, text };
}

export function buildPasswordResetConfirmationEmail(params: {
  recipientName: string;
  portalLabel: string;
  resetAtLabel: string;
}) {
  const year = new Date().getFullYear();
  const safeName = escapeHtml(params.recipientName || 'Team Member');
  const safePortal = escapeHtml(params.portalLabel);
  const safeTime = escapeHtml(params.resetAtLabel);

  const subject = `LCAPTECH ${params.portalLabel} — Password Changed Successfully`;

  const text = [
    `LCAPTECH Enterprise Portal — Password Reset Confirmation`,
    ``,
    `Hello ${params.recipientName || 'Team Member'},`,
    ``,
    `The password for your LCAPTECH ${params.portalLabel} account was successfully updated on ${params.resetAtLabel}.`,
    `For your security, all previous active sessions have been signed out.`,
    ``,
    `If you did not authorize this change, please contact your LCAPTECH administrator immediately.`,
    ``,
    `© ${year} LCAPTECH. All rights reserved.`,
  ].join('\n');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F8FAFC;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0F172A;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F8FAFC;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:24px 28px;background-color:#ECFDF5;border-bottom:1px solid #A7F3D0;">
              <span style="display:inline-block;font-size:18px;font-weight:800;letter-spacing:-0.02em;color:#0F172A;">LCAP<span style="color:#047857;">TECH</span></span>
              <span style="display:inline-block;margin-left:8px;padding:3px 9px;border-radius:9999px;background-color:#FFFFFF;border:1px solid #A7F3D0;font-size:11px;font-weight:600;color:#047857;">${safePortal}</span>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 8px;font-size:20px;font-weight:700;color:#0F172A;">Password Reset Completed</h1>
              <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#475569;">
                Hello ${safeName}, your LCAPTECH ${safePortal} account password was successfully updated on <strong>${safeTime}</strong>.
              </p>
              <div style="padding:14px 16px;border-radius:12px;background-color:#F8FAFC;border:1px solid #E2E8F0;margin-bottom:16px;">
                <p style="margin:0;font-size:13px;line-height:1.6;color:#334155;">
                  All previously active sessions and refresh tokens for your account have been revoked. Please sign in again with your new password.
                </p>
              </div>
              <p style="margin:0;font-size:12.5px;line-height:1.6;color:#64748B;">
                If you did not perform this change, please contact your LCAPTECH administrator immediately.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;background-color:#F8FAFC;border-top:1px solid #E2E8F0;text-align:center;">
              <p style="margin:0;font-size:11.5px;color:#64748B;">
                &copy; ${year} LCAPTECH. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, html, text };
}


export function buildContactEnquiryEmail(params: {
  fullName: string;
  email: string;
  companyName: string;
  phoneNumber: string;
  service: string;
  description: string;
  submittedDate: string;
  submittedTime: string;
}) {
  const year = new Date().getFullYear();
  const safeName = escapeHtml(params.fullName);
  const safeEmail = escapeHtml(params.email);
  const safeCompany = escapeHtml(params.companyName);
  const safePhone = escapeHtml(params.phoneNumber);
  const safeService = escapeHtml(params.service);
  const safeDescription = escapeHtml(params.description).replace(/\n/g, '<br/>');
  const safeDate = escapeHtml(params.submittedDate);
  const safeTime = escapeHtml(params.submittedTime);

  const replyHref = `mailto:${encodeURIComponent(params.email)}?subject=${encodeURIComponent(
    `Re: New Project Enquiry | LCAPTECH (${params.service})`
  )}`;

  const subject = 'New Project Enquiry | LCAPTECH';

  const text = [
    `LCAPTECH — New Project Enquiry`,
    ``,
    `A new enquiry has been received through the LCAPTECH website.`,
    ``,
    `Full Name: ${params.fullName}`,
    `Email Address: ${params.email}`,
    `Company Name: ${params.companyName}`,
    `Phone Number: ${params.phoneNumber}`,
    `Selected Service: ${params.service}`,
    `Submitted Date: ${params.submittedDate}`,
    `Submitted Time: ${params.submittedTime}`,
    `Source: LCAPTECH Website Contact Form`,
    ``,
    `Project Description:`,
    params.description,
    ``,
    `© ${year} LCAPTECH. All rights reserved.`,
  ].join('\n');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F8FAFC;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0F172A;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F8FAFC;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;box-shadow:0 10px 30px -18px rgba(15,23,42,0.12);">
          <tr>
            <td style="padding:22px 26px;background-color:#EFF6FF;border-bottom:1px solid #DBEAFE;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td>
                    <span style="display:inline-block;font-size:19px;font-weight:800;letter-spacing:-0.02em;color:#0F172A;">LCAP<span style="color:#1D4ED8;">TECH</span></span>
                    <span style="display:inline-block;margin-left:10px;padding:3px 10px;border-radius:9999px;background-color:#FFFFFF;border:1px solid #BFDBFE;font-size:11px;font-weight:600;color:#1D4ED8;">Website Enquiry</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:26px;">
              <h1 style="margin:0 0 6px;font-size:21px;font-weight:700;color:#0F172A;line-height:1.3;">New Project Enquiry</h1>
              <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#475569;">
                A new enquiry has been received through the LCAPTECH website.
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;background-color:#F8FAFC;">
                <tr>
                  <td style="padding:11px 14px;border-bottom:1px solid #E2E8F0;width:36%;font-size:12.5px;font-weight:600;color:#64748B;">Full Name</td>
                  <td style="padding:11px 14px;border-bottom:1px solid #E2E8F0;font-size:13.5px;font-weight:600;color:#0F172A;background-color:#FFFFFF;">${safeName}</td>
                </tr>
                <tr>
                  <td style="padding:11px 14px;border-bottom:1px solid #E2E8F0;font-size:12.5px;font-weight:600;color:#64748B;">Email Address</td>
                  <td style="padding:11px 14px;border-bottom:1px solid #E2E8F0;font-size:13.5px;font-weight:600;color:#1D4ED8;background-color:#FFFFFF;">
                    <a href="mailto:${safeEmail}" style="color:#1D4ED8;text-decoration:none;">${safeEmail}</a>
                  </td>
                </tr>
                <tr>
                  <td style="padding:11px 14px;border-bottom:1px solid #E2E8F0;font-size:12.5px;font-weight:600;color:#64748B;">Company Name</td>
                  <td style="padding:11px 14px;border-bottom:1px solid #E2E8F0;font-size:13.5px;font-weight:600;color:#0F172A;background-color:#FFFFFF;">${safeCompany}</td>
                </tr>
                <tr>
                  <td style="padding:11px 14px;border-bottom:1px solid #E2E8F0;font-size:12.5px;font-weight:600;color:#64748B;">Phone Number</td>
                  <td style="padding:11px 14px;border-bottom:1px solid #E2E8F0;font-size:13.5px;font-weight:600;color:#0F172A;background-color:#FFFFFF;">${safePhone}</td>
                </tr>
                <tr>
                  <td style="padding:11px 14px;border-bottom:1px solid #E2E8F0;font-size:12.5px;font-weight:600;color:#64748B;">Selected Service</td>
                  <td style="padding:11px 14px;border-bottom:1px solid #E2E8F0;font-size:13.5px;font-weight:600;color:#0F172A;background-color:#FFFFFF;">
                    <span style="display:inline-block;padding:3px 10px;border-radius:9999px;background-color:#EFF6FF;border:1px solid #BFDBFE;color:#1D4ED8;font-size:12px;font-weight:600;">${safeService}</span>
                  </td>
                </tr>
                <tr>
                  <td style="padding:11px 14px;border-bottom:1px solid #E2E8F0;font-size:12.5px;font-weight:600;color:#64748B;">Submitted Date</td>
                  <td style="padding:11px 14px;border-bottom:1px solid #E2E8F0;font-size:13px;color:#334155;background-color:#FFFFFF;">${safeDate}</td>
                </tr>
                <tr>
                  <td style="padding:11px 14px;border-bottom:1px solid #E2E8F0;font-size:12.5px;font-weight:600;color:#64748B;">Submitted Time</td>
                  <td style="padding:11px 14px;border-bottom:1px solid #E2E8F0;font-size:13px;color:#334155;background-color:#FFFFFF;">${safeTime}</td>
                </tr>
                <tr>
                  <td style="padding:11px 14px;font-size:12.5px;font-weight:600;color:#64748B;">Source</td>
                  <td style="padding:11px 14px;font-size:13px;color:#334155;background-color:#FFFFFF;">LCAPTECH Website Contact Form</td>
                </tr>
              </table>

              <div style="margin-top:18px;padding:16px;border-radius:12px;background-color:#F8FAFC;border:1px solid #E2E8F0;">
                <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#1D4ED8;">Project Description</p>
                <p style="margin:0;font-size:13.5px;line-height:1.65;color:#1E293B;word-break:break-word;">${safeDescription}</p>
              </div>

              <div style="margin-top:22px;text-align:center;">
                <a href="${replyHref}" style="display:inline-block;padding:12px 26px;border-radius:9999px;background-color:#1D4ED8;color:#FFFFFF;font-size:14px;font-weight:600;text-decoration:none;">Reply to Customer</a>
              </div>
            </td>
          </tr>

          <tr>
            <td style="padding:16px 26px;background-color:#F8FAFC;border-top:1px solid #E2E8F0;text-align:center;">
              <p style="margin:0;font-size:11.5px;color:#64748B;">
                &copy; ${year} LCAPTECH. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, html, text };
}