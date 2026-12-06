/**
 * Multilingual notifications — in-app + SMS (HDEV) + email (Resend) in each user's language.
 */
const env = require('../config/env');
const { query } = require('../config/db');
const { sendSms } = require('./sms');
const { sendEmail, layout } = require('./email');

const T = {
  payment_confirmed: {
    en: (d) => ({ title: 'Payment confirmed', body: `PSF Ngoma: We received ${d.amount} for ${d.business} (${d.year}) via ${d.channel}. Receipt ${d.receipt}. Balance: ${d.balance}. Thank you!` }),
    rw: (d) => ({ title: 'Ubwishyu bwemejwe', body: `PSF Ngoma: Twakiriye ${d.amount} bya ${d.business} (${d.year}) binyuze kuri ${d.channel}. Inyemezabwishyu ${d.receipt}. Hasigaye: ${d.balance}. Murakoze!` }),
    fr: (d) => ({ title: 'Paiement confirmé', body: `PSF Ngoma : Nous avons reçu ${d.amount} pour ${d.business} (${d.year}) via ${d.channel}. Reçu ${d.receipt}. Solde : ${d.balance}. Merci !` }),
  },
  payment_failed: {
    en: (d) => ({ title: 'Payment not completed', body: `PSF Ngoma: Your payment of ${d.amount} (ref ${d.ref}) was not completed. Please try again.` }),
    rw: (d) => ({ title: 'Ubwishyu ntibwarangiye', body: `PSF Ngoma: Ubwishyu bwanyu bwa ${d.amount} (ref ${d.ref}) ntibwarangiye. Mwongere mugerageze.` }),
    fr: (d) => ({ title: 'Paiement non abouti', body: `PSF Ngoma : Votre paiement de ${d.amount} (réf ${d.ref}) n'a pas abouti. Veuillez réessayer.` }),
  },
  invoice: {
    en: (d) => ({ title: `PSF contribution invoice ${d.year}`, body: `PSF Ngoma: Invoice ${d.invoice} for ${d.business}: ${d.amount} due for ${d.year}. Pay January–May (full or in parts) on PSF Ngoma via MoMo, Airtel or card.` }),
    rw: (d) => ({ title: `Inyemezabuguzi y'umusanzu wa PSF ${d.year}`, body: `PSF Ngoma: Inyemezabuguzi ${d.invoice} ya ${d.business}: ${d.amount} y'umwaka ${d.year}. Mwishyure kuva Mutarama kugeza Gicurasi (yose cyangwa mu byiciro) kuri PSF Ngoma.` }),
    fr: (d) => ({ title: `Facture de cotisation PSF ${d.year}`, body: `PSF Ngoma : Facture ${d.invoice} pour ${d.business} : ${d.amount} dus pour ${d.year}. Payez de janvier à mai (en une ou plusieurs fois) sur PSF Ngoma.` }),
  },
  contribution_reminder: {
    en: (d) => ({ title: 'Contribution reminder', body: `PSF Ngoma reminder: ${d.business} still owes ${d.balance} for ${d.year} (paid ${d.paid}). Deadline: 31 May. Pay on PSF Ngoma via MoMo, Airtel or card.` }),
    rw: (d) => ({ title: 'Kwibutsa umusanzu', body: `PSF Ngoma irabibutsa: ${d.business} isigaje kwishyura ${d.balance} by'umwaka ${d.year} (byishyuwe ${d.paid}). Itariki ntarengwa: 31 Gicurasi. Ishyura kuri PSF Ngoma.` }),
    fr: (d) => ({ title: 'Rappel de cotisation', body: `Rappel PSF Ngoma : ${d.business} doit encore ${d.balance} pour ${d.year} (payé ${d.paid}). Date limite : 31 mai. Payez sur PSF Ngoma.` }),
  },
  training_reminder: {
    en: (d) => ({ title: 'Training tomorrow', body: `PSF Ngoma reminder: "${d.title}" starts ${d.when}${d.venue ? ' at ' + d.venue : ''}. See you there!` }),
    rw: (d) => ({ title: 'Amahugurwa ni ejo', body: `PSF Ngoma irabibutsa: amahugurwa "${d.title}" azatangira ${d.when}${d.venue ? ' i ' + d.venue : ''}. Muzaze!` }),
    fr: (d) => ({ title: 'Formation demain', body: `Rappel PSF Ngoma : « ${d.title} » commence le ${d.when}${d.venue ? ' à ' + d.venue : ''}. À bientôt !` }),
  },
  event_reminder: {
    en: (d) => ({ title: 'Event tomorrow', body: `PSF Ngoma reminder: ${d.title} — ${d.when}${d.venue ? ', ' + d.venue : ''}.` }),
    rw: (d) => ({ title: 'Igikorwa ni ejo', body: `PSF Ngoma irabibutsa: ${d.title} — ${d.when}${d.venue ? ', ' + d.venue : ''}.` }),
    fr: (d) => ({ title: 'Événement demain', body: `Rappel PSF Ngoma : ${d.title} — ${d.when}${d.venue ? ', ' + d.venue : ''}.` }),
  },
  business_review: {
    en: (d) => ({ title: `Business ${d.decisionText.en}`, body: `PSF Ngoma: Your business "${d.business}" was ${d.decisionText.en}.${d.note ? ' Note: ' + d.note : ''}` }),
    rw: (d) => ({ title: `Ubucuruzi ${d.decisionText.rw}`, body: `PSF Ngoma: Ubucuruzi bwanyu "${d.business}" ${d.decisionText.rw}.${d.note ? ' Icyitonderwa: ' + d.note : ''}` }),
    fr: (d) => ({ title: `Entreprise ${d.decisionText.fr}`, body: `PSF Ngoma : Votre entreprise « ${d.business} » a été ${d.decisionText.fr}.${d.note ? ' Note : ' + d.note : ''}` }),
  },
  complaint_update: {
    en: (d) => ({ title: `Complaint ${d.tracking} updated`, body: `PSF Ngoma: Complaint ${d.tracking} is now "${d.status}".${d.note ? ' ' + d.note : ''}` }),
    rw: (d) => ({ title: `Ikirego ${d.tracking} cyavuguruwe`, body: `PSF Ngoma: Ikirego ${d.tracking} kigeze ku rwego "${d.status}".${d.note ? ' ' + d.note : ''}` }),
    fr: (d) => ({ title: `Plainte ${d.tracking} mise à jour`, body: `PSF Ngoma : La plainte ${d.tracking} est maintenant « ${d.status} ».${d.note ? ' ' + d.note : ''}` }),
  },
  certificate_issued: {
    en: (d) => ({ title: 'Certificate issued', body: `PSF Ngoma: Congratulations! Your certificate ${d.number} for "${d.training}" is ready in PSF Ngoma.` }),
    rw: (d) => ({ title: 'Icyemezo cyatanzwe', body: `PSF Ngoma: Twishimiye! Icyemezo cyanyu ${d.number} cy'amahugurwa "${d.training}" kiraboneka muri PSF Ngoma.` }),
    fr: (d) => ({ title: 'Certificat délivré', body: `PSF Ngoma : Félicitations ! Votre certificat ${d.number} pour « ${d.training} » est disponible sur PSF Ngoma.` }),
  },
  welcome: {
    en: (d) => ({ title: 'Welcome to PSF Ngoma', body: `Welcome ${d.name}! Your PSF Ngoma account is ready. Register your business to get started.` }),
    rw: (d) => ({ title: 'Murakaza neza kuri PSF Ngoma', body: `Murakaza neza ${d.name}! Konti yanyu ya PSF Ngoma yateguwe. Andikisha ubucuruzi bwanyu mutangire.` }),
    fr: (d) => ({ title: 'Bienvenue sur PSF Ngoma', body: `Bienvenue ${d.name} ! Votre compte PSF Ngoma est prêt. Enregistrez votre entreprise pour commencer.` }),
  },
  password_reset: {
    en: (d) => ({ title: 'Password reset code', body: `PSF Ngoma: your password reset code is ${d.code}. It expires in 15 minutes.` }),
    rw: (d) => ({ title: "Kode yo guhindura ijambo ry'ibanga", body: `PSF Ngoma: kode yanyu ni ${d.code}. Izarangira mu minota 15.` }),
    fr: (d) => ({ title: 'Code de réinitialisation', body: `PSF Ngoma : votre code est ${d.code}. Il expire dans 15 minutes.` }),
  },
};

function render(type, lang, data) {
  const tpl = T[type] || {};
  return (tpl[lang] || tpl.en)(data);
}

/** Demo accounts never get real SMS/email (so seed data can't message real people). */
const isDemo = (user) => env.demoSafeMode && /@psf\.demo$/i.test(user.email || '');

/**
 * Notify one user in their language.
 * @param {object} user  {id, phone, email, language, full_name}
 * @param {string} type  template key
 * @param {object} data  template values
 * @param {object} opts  {sms, email, link, attachments:[{filename,content}], rows:[[k,v]], cta:{label,url}}
 */
async function notifyUser(user, type, data, opts = {}) {
  const lang = user.language || 'rw';
  const { title, body } = render(type, lang, data);
  await query('INSERT INTO notifications (user_id, type, title, body, link) VALUES (?,?,?,?,?)',
    [user.id, type, title, body, opts.link || null]).catch((e) => console.error('[notify]', e.message));
  if (isDemo(user)) return { title, body, external: false };

  const jobs = [];
  if (opts.sms !== false && user.phone) jobs.push(sendSms(user.phone, body, user.full_name, type));
  if (opts.email !== false && user.email) {
    const html = layout({
      title,
      intro: `<p>${lang === 'fr' ? 'Bonjour' : lang === 'rw' ? 'Muraho' : 'Hello'} ${user.full_name},</p><p>${body.replace(/^PSF( Ngoma)?\s*:\s*/, '')}</p>`,
      rows: opts.rows || [],
      cta: { label: lang === 'fr' ? 'Ouvrir PSF Ngoma' : lang === 'rw' ? 'Fungura PSF Ngoma' : 'Open PSF Ngoma', url: `${env.appUrl}${opts.link || '/app'}` },
    });
    jobs.push(sendEmail(user.email, title, html, opts.attachments || []));
  }
  // Fire-and-forget so API responses stay fast
  Promise.allSettled(jobs);
  return { title, body, external: true };
}

/** Simple in-app notification with custom text. */
async function inApp(userId, type, title, body, link) {
  await query('INSERT INTO notifications (user_id, type, title, body, link) VALUES (?,?,?,?,?)',
    [userId, type, title, body, link || null]).catch(() => {});
}

module.exports = { notifyUser, inApp, render, isDemo };
