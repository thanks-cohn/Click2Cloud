// Presentation only. Do not use this module to generate, store or validate a license.
const escapeHtml = value => String(value).replace(/[&<>"']/g, c =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const bundled = {};
const defaults = {
  "subject": "Your ReDown Premium license",
  "greeting": "You're Premium!",
  "body": "Thank you for choosing ReDown. Your payment has been verified.",
  "sandboxBody": "Thank you for trying ReDown. Your sandbox payment has been verified.",
  "signoff": "Tinker & Co.",
  "alt": "Cluddy welcomes you to ReDown Premium",
  "button": "How to activate",
  "label": "Your license key:"
};

export function licenseMail({ mode, senderAddress, code }, assets = bundled) {
  const sandbox = mode === 'sandbox';
  const m = assets.message;
  const copy = Object.keys(defaults).every(k => typeof m?.[k] === 'string' && m[k].trim() && !/[\x00-\x1f\x7f]/.test(m[k]))
    ? m : defaults;
  const subject = (sandbox ? '[Sandbox] ' : '') + copy.subject;
  const greeting = sandbox ? copy.sandboxBody : copy.body;
  const image = assets.png ? '<img src="cid:cluddy" width="128" style="display:block;max-width:100%;height:auto" alt="'+escapeHtml(copy.alt)+'">' : '';
  const instruction = 'Keep this key private. Open ReDown, choose Enter License Key, and activate up to three installations in total. Choose Manage License once activated.';
  const sandboxNotice = sandbox ? 'This is a sandbox license, not a live purchase.' : '';
  const url = 'https://redown.online/how-to-activate.html';
  const text = [copy.greeting, greeting, copy.label, code, instruction, sandboxNotice, url, copy.signoff].filter(Boolean).join('\n\n');
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:24px 12px;background:#eee9dd;color:#202329;font-family:Arial,sans-serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#fffdf6;border:2px solid #202329;border-radius:14px">
<tr><td style="padding:24px;border-bottom:2px solid #202329"><div style="font-size:27px;font-weight:bold;color:#065f46">ReDown</div><div style="font-size:12px;color:#4d525e;margin-top:4px">DRIVE + DROPBOX + ONEDRIVE · + LOCAL</div></td></tr>
<tr><td style="padding:24px">${image}<h1 style="font-size:26px;line-height:1.2;margin:0 0 14px;color:#065f46">${escapeHtml(copy.greeting)}</h1>
<p style="font-size:16px;line-height:1.6;margin:0 0 20px">${escapeHtml(greeting)}</p>
<p style="font-size:14px;font-weight:bold;margin:0 0 8px">${escapeHtml(copy.label)}</p>
<div style="background:#d1fae5;border:1px solid #047857;border-radius:8px;padding:16px;font: bold 16px/1.5 monospace;word-break:break-all;overflow-wrap:anywhere;color:#064e3b">${escapeHtml(code)}</div>
<p style="font-size:15px;line-height:1.6;margin:20px 0">${escapeHtml(instruction)}</p>
${sandboxNotice ? '<p style="font-weight:bold;color:#94640c">'+escapeHtml(sandboxNotice)+'</p>' : ''}
<p style="margin:20px 0 0"><a href="${url}" style="display:inline-block;padding:12px 18px;background:#065f46;border:1px solid #064e3b;border-radius:6px;color:#fff;text-decoration:none;font-weight:bold">${escapeHtml(copy.button)}</a></p></td></tr>
<tr><td style="padding:18px 24px;border-top:1px solid #202329;font-size:13px;color:#4d525e">${escapeHtml(copy.signoff)}</td></tr>
</table></td></tr></table></body></html>`;
  return { from: 'ReDown by Tinker & Co. <' + senderAddress + '>', subject, text, html,
    ...(assets.png && { attachments: [{ filename:'mascot.png', content:assets.png, content_id:'cluddy', content_type:'image/png' }] }) };
}
