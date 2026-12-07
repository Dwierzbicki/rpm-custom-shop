export type CustomerNoticeKind='welcome'|'password_changed'|'login_notice';
export type CustomerMailKind='register'|'reset'|CustomerNoticeKind;
export type CustomerMailLanguage='pl'|'en';
const copy={
 pl:{
 register:{subject:'RPM Custom — Potwierdź swój adres e-mail',preheader:'Dokończ tworzenie konta My RPM.',eyebrow:'AKTYWACJA KONTA',heading:'Witaj w My RPM!',intro:'Dziękujemy za zainteresowanie kontem RPM Custom. Potwierdź swój adres e-mail i ustaw hasło, aby uzyskać dostęp do konta.',cta:'Potwierdź adres e-mail',detail:'Jeżeli masz już konto, ten link pozwoli Ci ustawić nowe hasło.'},
 reset:{subject:'RPM Custom — Odzyskiwanie dostępu do konta',preheader:'Bezpiecznie ustaw nowe hasło do My RPM.',eyebrow:'BEZPIECZEŃSTWO KONTA',heading:'Ustaw nowe hasło',intro:'Otrzymaliśmy prośbę o odzyskanie dostępu do My RPM. Aby ustawić nowe hasło, użyj przycisku poniżej.',cta:'Ustaw nowe hasło',detail:'Po ustawieniu hasła wszystkie dotychczasowe sesje konta zostaną zakończone.'},
 welcome:{subject:'RPM Custom — Twoje konto jest aktywne',preheader:'Witaj w społeczności My RPM.',eyebrow:'KONTO AKTYWNE',heading:'Witaj w My RPM!',intro:'Twoje konto zostało utworzone. Możesz teraz zapisywać części i konfiguracje w garażu, przeglądać przypisane zamówienia i zarządzać swoim profilem.',cta:'Przejdź do My RPM',detail:'Korzystanie z konta jest dobrowolne. Regulamin i informacje o prywatności znajdziesz na stronie RPM Custom.'},
 password_changed:{subject:'RPM Custom — Hasło do konta zostało zmienione',preheader:'Potwierdzenie zmiany hasła do My RPM.',eyebrow:'BEZPIECZEŃSTWO KONTA',heading:'Hasło zostało zmienione',intro:'Hasło do Twojego konta My RPM zostało pomyślnie zmienione. Dotychczasowe sesje zostały unieważnione.',cta:'Sprawdź bezpieczeństwo konta',detail:'Jeżeli nie rozpoznajesz tej operacji, odzyskaj dostęp przez stronę RPM Custom i skontaktuj się z nami.'},
 login_notice:{subject:'RPM Custom — Informacja o logowaniu do My RPM',preheader:'Odnotowaliśmy pomyślne logowanie.',eyebrow:'BEZPIECZEŃSTWO KONTA',heading:'Logowanie do My RPM',intro:'Odnotowaliśmy pomyślne logowanie do Twojego konta. Jeśli to Ty, nie musisz nic robić.',cta:'Sprawdź bezpieczeństwo konta',detail:'Jeśli nie rozpoznajesz logowania, zmień hasło i zakończ wszystkie sesje. Powiadomienia o logowaniu są ograniczone czasowo; nie potwierdzają tożsamości urządzenia.'},
 noticeSecurity:'Wiadomość informacyjna. Nie zawiera hasła ani linku do automatycznego logowania. W razie wątpliwości wejdź samodzielnie na rpmcustom.pl lub napisz na info@rpmcustom.pl.',
 expiry:'Ważność linku',single:'Link jest jednorazowy.',minutes:'minut',fallback:'Przycisk nie działa? Skopiuj poniższy adres i wklej go do przeglądarki:',security:'Nie inicjowałeś tej operacji? Zignoruj wiadomość. Bez użycia linku Twoje hasło nie zostanie zmienione. Nie udostępniaj linku innym osobom.',signoff:'Pozdrawiamy,',team:'Zespół RPM Custom',automatic:'Wiadomość automatyczna związana z obsługą Twojego konta.',privacy:'Informacje o danych osobowych'
 },
 en:{
 register:{subject:'RPM Custom — Verify your email address',preheader:'Finish setting up your My RPM account.',eyebrow:'ACCOUNT ACTIVATION',heading:'Welcome to My RPM!',intro:'Thank you for your interest in an RPM Custom account. Verify your email address and set a password to access your account.',cta:'Verify email address',detail:'If you already have an account, this link lets you set a new password.'},
 reset:{subject:'RPM Custom — Recover account access',preheader:'Securely set a new My RPM password.',eyebrow:'ACCOUNT SECURITY',heading:'Set a new password',intro:'We received a request to recover access to My RPM. Use the button below to set a new password.',cta:'Set a new password',detail:'Setting a new password will end all existing account sessions.'},
 welcome:{subject:'RPM Custom — Your account is active',preheader:'Welcome to My RPM.',eyebrow:'ACCOUNT ACTIVE',heading:'Welcome to My RPM!',intro:'Your account has been created. You can now save parts and configurations in your garage, view linked orders and manage your profile.',cta:'Open My RPM',detail:'Your account is optional. The account terms and privacy information are available on the RPM Custom website.'},
 password_changed:{subject:'RPM Custom — Your password has changed',preheader:'Confirmation of your My RPM password change.',eyebrow:'ACCOUNT SECURITY',heading:'Your password has changed',intro:'Your My RPM password was successfully changed. All previous sessions have been revoked.',cta:'Check account security',detail:'If you did not make this change, recover access through the RPM Custom website and contact us.'},
 login_notice:{subject:'RPM Custom — My RPM sign-in notice',preheader:'A successful sign-in was recorded.',eyebrow:'ACCOUNT SECURITY',heading:'My RPM sign-in',intro:'A successful sign-in to your account was recorded. If this was you, no action is needed.',cta:'Check account security',detail:'If you do not recognise this sign-in, change your password and end all sessions. Sign-in notices are rate limited and do not identify a device.'},
 noticeSecurity:'This informational message contains no password or automatic sign-in link. If unsure, visit rpmcustom.pl directly or contact info@rpmcustom.pl.',
 expiry:'Link validity',single:'This link can only be used once.',minutes:'minutes',fallback:'Button not working? Copy the address below into your browser:',security:'Did not request this? Ignore this email. Your password will not change unless the link is used. Do not share this link with anyone.',signoff:'Best regards,',team:'The RPM Custom team',automatic:'An automated message about your account.',privacy:'Personal data information'
 }
} as const;
const escapeHtml=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]??c));
export function customerMailTemplate(kind:CustomerMailKind,language:CustomerMailLanguage,token:string|null,minutes=30){
 // Only the canonical first-party origin. Null is reserved for a non-functional preview.
 if(token!==null&&!/^[A-Za-z0-9_-]{43}$/.test(token))throw Error('Invalid mail token');
 const isLink=kind==='register'||kind==='reset';
 if(!isLink&&token!==null)throw Error('Notices must not contain tokens');
 const url=isLink?(token===null?'https://rpmcustom.pl/login#preview-only':'https://rpmcustom.pl/login#setup='+token):'https://rpmcustom.pl/account'+(kind==='welcome'?'':'?tab=security');
 const c=copy[language],m=c[kind],e=escapeHtml,href=e(url);
 const validity=minutes+' '+c.minutes;
 const security=isLink?c.security:c.noticeSecurity;
 const text=[m.heading,'',m.intro,'',m.cta+': '+url,'',...(isLink?[c.expiry+': '+validity+'. '+c.single]:[]),m.detail,'',security,'',c.signoff,c.team,'https://rpmcustom.pl',c.automatic].join('\n');
 const html=`<!doctype html><html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>${e(m.subject)}</title></head>
 <body style="margin:0;padding:0;background:#eef0f4;color:#17191f;font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%;">
 <div style="display:none;font-size:1px;line-height:1px;color:#eef0f4;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all">${e(m.preheader)}</div>
 <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;background:#eef0f4"><tr><td align="center" style="padding:24px 12px">
 <!--[if mso]><table role="presentation" width="600" cellspacing="0" cellpadding="0"><tr><td><![endif]-->
 <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;background:#fff;border-collapse:collapse">
 <tr><td style="background:#101114;padding:28px 26px;border-bottom:4px solid #e72f59">
 <img src="https://rpmcustom.pl/optimized/logo.webp" alt="RPM Custom" width="156" style="display:block;width:156px;max-width:100%;height:auto;color:#fff;font-size:22px;font-weight:bold;border:0">
 <div style="color:#bfc3cc;font-size:10px;font-weight:bold;letter-spacing:1.6px;margin-top:12px">PERFORMANCE PARTS &amp; ENGINEERING</div></td></tr>
 <tr><td style="padding:32px 26px 26px">
 <div style="font-size:11px;line-height:1.4;font-weight:800;letter-spacing:1.4px;color:#b91d46">MY RPM &nbsp;/&nbsp; ${e(m.eyebrow)}</div>
 <h1 style="font-size:30px;line-height:1.2;letter-spacing:-.7px;margin:12px 0 16px;color:#111319">${e(m.heading)}</h1>
 <p style="font-size:15px;line-height:1.7;color:#464d59;margin:0 0 25px">${e(m.intro)}</p>
 <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td align="center" bgcolor="#c82049" style="border-radius:8px;mso-padding-alt:16px 20px"><a href="${href}" style="display:block;padding:16px 20px;color:#fff;font-size:15px;font-weight:700;line-height:1.4;text-decoration:none;mso-padding-alt:0">${e(m.cta)}</a></td></tr></table>
 <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:24px;background:#f4f5f7;border-collapse:separate;border-radius:8px"><tr><td style="padding:16px 18px;font-size:13px;line-height:1.6;color:#4b5260">${isLink?`<strong style="color:#17191f">${e(c.expiry)}: ${e(validity)}</strong><br>${e(c.single)}<br>`:""}${e(m.detail)}</td></tr></table>
 <p style="font-size:13px;line-height:1.6;color:#626b78;margin:22px 0 6px">${e(c.fallback)}</p>
 <p style="font-size:12px;line-height:1.6;word-break:break-all;overflow-wrap:anywhere;margin:0 0 22px"><a href="${href}" style="color:#a51b3d;word-break:break-all">${href}</a></p>
 <p style="font-size:13px;line-height:1.65;color:#626b78;border-top:1px solid #e5e7ec;padding-top:18px;margin:0 0 22px">${e(security)}</p>
 <p style="font-size:14px;line-height:1.6;margin:0">${e(c.signoff)}<br><strong>${e(c.team)}</strong></p>
 </td></tr>
 <tr><td align="center" style="background:#101114;padding:22px 20px;font-size:12px;line-height:1.7;color:#c5c8d0"><strong style="color:#fff">RPM CUSTOM</strong><br>${e(c.automatic)}<br><a href="https://rpmcustom.pl" style="color:#ff879d;text-decoration:underline">rpmcustom.pl</a> &nbsp;·&nbsp; <a href="https://rpmcustom.pl/informacje#dane-osobowe" style="color:#d4d7df;text-decoration:underline">${e(c.privacy)}</a></td></tr>
 </table><!--[if mso]></td></tr></table><![endif]-->
 </td></tr></table></body></html>`;
 return {subject:m.subject,text,html};
}
