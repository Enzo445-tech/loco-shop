// Admin : Notifications (e-mails automatiques) — liste, modèle avec aperçu et e-mail de test, réglages, historique
import { html, raw } from 'hono/html';
import { icon } from './views.js';
import { sanitizeHtml } from './sanitize.js';
import {
  EMAIL_DEFAULTS, TEMPLATES, VARS, buttonUrlFor, emailSettings, getTemplate, isEmailConfigured, renderEmail, sampleVars, sendTest, siteUrl,
} from '../email.js';

const dt = (s) => (s ? new Date(s.replace(' ', 'T') + 'Z').toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }) : '');
const LOG_STATUS = {
  sent: ['Envoyé', 'green'],
  test: ['Test envoyé', 'blue'],
  failed: ['Échec', 'red'],
  not_configured: ['Pas parti (Brevo pas connecté)', 'yellow'],
};
const parse = (v) => { try { return JSON.parse(v || '{}') || {}; } catch { return {}; } };
const setSetting = (db, key, value) => db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').bind(key, value).run();

export const tabs = (active) => html`<nav class="tabs">
  <a href="/admin/notifications" class="${active === 'list' ? 'on' : ''}">E-mails</a>
  <a href="/admin/notifications/devices" class="${active === 'devices' ? 'on' : ''}">Sur tes appareils</a>
  <a href="/admin/notifications/settings" class="${active === 'settings' ? 'on' : ''}">Réglages</a>
  <a href="/admin/notifications/log" class="${active === 'log' ? 'on' : ''}">Historique d'envoi</a></nav>`;

export const header = html`<header class="ph"><div><h1>Notifications</h1><p class="muted">Les e-mails envoyés automatiquement à tes clients et à toi, et les alertes sur tes appareils.</p></div></header>`;

const brevoCard = (configured, es) => (configured && es.sender_email && es.admin_email ? '' : html`
  <section class="card notif-setup">
    <div class="notif-setup-ic">${icon('info')}</div>
    <div>
      <h2>${configured ? 'Presque prêt' : 'Les e-mails ne partent pas encore'}</h2>
      ${configured ? '' : html`<p>Tout est prêt de ce côté : il reste à relier ton compte <b>Brevo</b> (le service qui envoie les e-mails). En attendant, tu peux déjà modifier les textes et voir l'aperçu. Chaque e-mail qui <i>aurait</i> dû partir est noté dans l'historique.</p>`}
      <ol class="steps">
        ${configured ? '' : html`<li>Relier Brevo : on le fait ensemble (une clé à créer chez Brevo, puis à coller dans Cloudflare en « Secret »).</li>`}
        ${es.sender_email ? '' : html`<li>Saisir l'<b>adresse d'expédition</b> dans <a href="/admin/notifications/settings">Réglages</a> (elle doit être validée dans Brevo).</li>`}
        ${es.admin_email ? '' : html`<li>Saisir <b>ton adresse</b> pour recevoir les alertes (nouvelle commande, stock bas…) dans <a href="/admin/notifications/settings">Réglages</a>.</li>`}
      </ol>
    </div>
  </section>`);

const row = (t) => html`<tr data-href="/admin/notifications/${t.key}">
  <td class="notif-ic">${icon(t.icon)}</td>
  <td><a href="/admin/notifications/${t.key}"><b>${t.label}</b></a>${t.custom ? html` <span class="badge b-blue">Modifié</span>` : ''}<br><small class="muted">${t.when}</small></td>
  <td class="r"><form method="post" action="/admin/notifications/${t.key}/toggle"><button type="submit" class="switch ${t.enabled ? 'on' : ''}" title="${t.enabled ? 'Activé : cliquer pour ne plus envoyer cet e-mail' : 'Désactivé : cliquer pour l\'envoyer'}"><i></i><span>${t.enabled ? 'Activé' : 'Désactivé'}</span></button></form></td>
</tr>`;

const listView = ({ templates, configured, es }) => html`
  ${header}${tabs('list')}
  ${brevoCard(configured, es)}
  <section class="card flush">
    <h2 class="card-h">Pour tes clients <small class="muted">(en anglais, comme le site)</small></h2>
    <table class="tbl big"><tbody>${templates.filter((t) => t.group === 'client').map(row)}</tbody></table>
  </section>
  <section class="card flush">
    <h2 class="card-h">Pour toi <small class="muted">(envoyés à ${es.admin_email || html`<a href="/admin/notifications/settings">ton adresse, à saisir</a>`})</small></h2>
    <table class="tbl big"><tbody>${templates.filter((t) => t.group === 'admin').map(row)}</tbody></table>
  </section>`;

const settingsView = ({ es, configured }) => html`
  ${header}${tabs('settings')}
  <form method="post" action="/admin/notifications/settings">
    <section class="card">
      <h2>Expéditeur</h2>
      <div class="grid2">
        <label class="fld"><span>Nom affiché</span><input name="sender_name" value="${es.sender_name}" maxlength="60" required></label>
        <label class="fld"><span>Adresse d'expédition</span><input type="email" name="sender_email" value="${es.sender_email}" maxlength="200" placeholder="ex. hello@lococlothings.com"></label>
      </div>
      <p class="hint">L'adresse d'expédition doit être validée dans Brevo (Expéditeurs). Idéalement une adresse en @lococlothings.com, pour que les e-mails n'arrivent pas dans les spams.</p>
      <label class="fld"><span>Adresse de réponse (facultatif)</span><input type="email" name="reply_to" value="${es.reply_to}" maxlength="200" placeholder="si vide : l'adresse d'expédition"></label>
      <p class="hint">Les e-mails demandent aux clients de ne pas répondre et renvoient vers le formulaire de contact du site. Si un client répond quand même, sa réponse arrive à cette adresse.</p>
    </section>
    <section class="card">
      <h2>Tes alertes</h2>
      <label class="fld"><span>Ton adresse pour recevoir les alertes</span><input type="email" name="admin_email" value="${es.admin_email}" maxlength="200" placeholder="ton adresse e-mail"></label>
      <p class="hint">Nouvelle commande, stock bas, nouvelle demande de retour, nouveau message.</p>
    </section>
    <section class="card">
      <h2>Retours</h2>
      <label class="fld"><span>Adresse où les clients renvoient les articles</span><textarea name="return_address" rows="4" maxlength="400" placeholder="LOCO Clothings&#10;Rue…&#10;Code postal Ville&#10;France">${es.return_address}</textarea></label>
      <p class="hint">Elle apparaît dans l'e-mail « Retour accepté ». Elle n'est jamais affichée sur le site.</p>
    </section>
    <section class="card">
      <h2>Bas de chaque e-mail</h2>
      <label class="fld"><span>Petit texte (en anglais)</span><textarea name="footer" rows="2" maxlength="300">${es.footer}</textarea></label>
      <p class="hint">Le logo de ta boutique apparaît en haut de chaque e-mail, sur fond noir.</p>
    </section>
    <section class="card">
      <h2>Connexion Brevo</h2>
      <p>${configured ? html`<span class="badge b-green">${icon('check')}Connecté</span> La clé Brevo est en place.` : html`<span class="badge b-yellow">Pas encore connecté</span> On le fait ensemble : la clé se met dans Cloudflare, jamais ici.`}</p>
    </section>
    <div class="savebar"><span></span><button class="btn primary" type="submit">Enregistrer</button></div>
  </form>`;

const logView = ({ rows }) => html`
  ${header}${tabs('log')}
  <p class="hint">Les 500 derniers e-mails. « Pas parti » veut dire que l'e-mail se serait bien déclenché, mais que Brevo n'est pas encore relié.</p>
  <section class="card flush">
    ${rows.length ? html`<table class="tbl big">
      <thead><tr><th>Date</th><th>E-mail</th><th class="m-hide">Destinataire</th><th>État</th></tr></thead>
      <tbody>${rows.map((r) => { const [l, col] = LOG_STATUS[r.status] || [r.status, 'grey']; return html`<tr ${r.order_id ? raw(`data-href="/admin/orders/${r.order_id}"`) : ''}>
        <td class="nowrap">${dt(r.created_at)}</td>
        <td><b>${TEMPLATES[r.template]?.label || r.template.replace(/^test_/, '')}</b><br><small class="muted">${r.subject}</small><small class="m-only muted">${r.recipient}</small></td>
        <td class="m-hide">${r.recipient}</td>
        <td><span class="badge b-${col}">${l}</span>${r.error && r.status === 'failed' ? html`<br><small class="neg">${r.error}</small>` : ''}</td></tr>`; })}</tbody></table>`
      : html`<p class="empty pad">Aucun e-mail pour l'instant.</p>`}
  </section>`;

const editView = ({ t, es, configured }) => html`
  <header class="ph">
    <div><a class="back" href="/admin/notifications">${icon('back')}Notifications</a>
      <h1>${t.label}</h1><p class="muted">${t.when}</p></div>
  </header>
  <form method="post" action="/admin/notifications/${t.key}" class="notif-edit" data-notif-edit="${t.key}">
    <div class="notif-cols">
      <div>
        <section class="card">
          <label class="check"><input type="checkbox" name="enabled" value="1" ${t.enabled ? raw('checked') : ''}> Envoyer cet e-mail automatiquement</label>
          <label class="fld"><span>Objet de l'e-mail</span><input name="subject" value="${t.subject}" maxlength="200" required data-nf></label>
          <label class="fld"><span>Titre</span><input name="heading" value="${t.heading}" maxlength="200" data-nf></label>
          <div class="fld"><span>Texte</span>
            <div class="rte">
              <div class="rte-bar" role="toolbar" aria-label="Mise en forme">
                <button type="button" data-cmd="bold" title="Gras" aria-label="Gras"><b>G</b></button>
                <button type="button" data-cmd="italic" title="Italique" aria-label="Italique"><i>I</i></button>
                <button type="button" data-cmd="insertUnorderedList" title="Liste à puces" aria-label="Liste à puces">${icon('list')}</button>
                <button type="button" data-cmd="createLink" title="Lien" aria-label="Lien">${icon('link')}</button>
                <button type="button" data-cmd="removeFormat" title="Enlever la mise en forme" aria-label="Enlever la mise en forme">${icon('clear')}</button>
              </div>
              <div class="rte-body rich" contenteditable="true" data-rte="body" data-nf>${raw(t.body)}</div>
            </div>
            <input type="hidden" name="body" value="">
          </div>
          ${t.button ? html`<label class="fld"><span>Texte du bouton <small class="muted">(vide = pas de bouton)</small></span><input name="button_label" value="${t.button_label}" maxlength="60" data-nf></label>`
            : html`<input type="hidden" name="button_label" value="">`}
        </section>
        <section class="card">
          <h2>Insérer une information</h2>
          <p class="hint">Clique là où tu veux l'information (objet, titre ou texte), puis sur une étiquette. Elle sera remplacée par la vraie valeur dans chaque e-mail.</p>
          <div class="chips">${t.vars.map((v) => html`<button type="button" class="chip-var" data-var="${v}">${VARS[v]}</button>`)}</div>
        </section>
        <div class="notif-actions">
          <button class="btn primary" type="submit">Enregistrer</button>
          ${t.custom ? html`<button class="btn" type="submit" formaction="/admin/notifications/${t.key}/reset" data-confirm="Remettre le texte d'origine ? Tes modifications de cet e-mail seront perdues.">Remettre le texte d'origine</button>` : ''}
        </div>
      </div>
      <div class="notif-side">
        <section class="card flush notif-preview">
          <div class="notif-ph">
            <div><small class="muted">Objet</small><b data-pv-subject></b></div>
            <nav class="tabs seg"><a href="#" class="on" data-pv-size="desktop" title="Ordinateur">${icon('desktop')}</a><a href="#" data-pv-size="mobile" title="Téléphone">${icon('mobile')}</a></nav>
          </div>
          <div class="notif-frame"><iframe title="Aperçu de l'e-mail" data-pv sandbox="allow-same-origin"></iframe></div>
        </section>
        <section class="card">
          <h2>Envoyer un e-mail de test</h2>
          <div class="row-form"><input type="email" value="${es.admin_email}" placeholder="adresse e-mail" aria-label="Adresse pour le test" data-test-to>
            <button type="button" class="btn" data-test-send>${icon('send')}Envoyer</button></div>
          <p class="hint" data-test-msg>${configured ? 'Le test utilise ta dernière commande comme exemple (rien n\'est modifié).' : 'Brevo n\'est pas encore relié : le test ne partira pas encore. L\'aperçu ci-dessus est exactement ce qui sera envoyé.'}</p>
        </section>
      </div>
    </div>
  </form>`;

export function notificationRoutes(admin, page) {
  admin.get('/notifications', async (c) => {
    const s = c.get('settings') || {};
    const templates = Object.keys(TEMPLATES).map((k) => getTemplate(s, k));
    return page(c, { title: 'Notifications', active: 'notifications', body: listView({ templates, configured: isEmailConfigured(c.env), es: emailSettings(s) }) });
  });

  admin.get('/notifications/settings', (c) => page(c, { title: 'Notifications', active: 'notifications',
    body: settingsView({ es: emailSettings(c.get('settings') || {}), configured: isEmailConfigured(c.env) }) }));

  admin.post('/notifications/settings', async (c) => {
    const f = await c.req.parseBody();
    const mail = (v) => { const x = String(v || '').trim().toLowerCase().slice(0, 200); return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x) ? x : ''; };
    const text = (v, n) => String(v || '').replace(/\r/g, '').trim().slice(0, n);
    const es = {
      sender_name: text(f.sender_name, 60).replace(/\n/g, ' ') || EMAIL_DEFAULTS.sender_name,
      sender_email: mail(f.sender_email), reply_to: mail(f.reply_to), admin_email: mail(f.admin_email),
      return_address: text(f.return_address, 400), footer: text(f.footer, 300),
    };
    await setSetting(c.env.DB, 'email_settings', JSON.stringify(es));
    return c.redirect('/admin/notifications/settings?ok=settings', 303);
  });

  admin.get('/notifications/log', async (c) => {
    const { results } = await c.env.DB.prepare('SELECT * FROM email_log ORDER BY id DESC LIMIT 500').all();
    return page(c, { title: 'Notifications', active: 'notifications', body: logView({ rows: results }) });
  });

  // Aperçu (pendant la frappe) : modèle en cours de modification + exemple
  admin.post('/notifications/preview', async (c) => {
    const b = await c.req.json().catch(() => ({}));
    if (!TEMPLATES[b.key]) return c.json({ error: 'Modèle inconnu' }, 400);
    const s = c.get('settings') || {};
    const tpl = { ...getTemplate(s, b.key), ...draftOf(b) };
    const vars = await sampleVars(c.env.DB, s, b.key);
    const mail = renderEmail({ settings: s, tpl, vars, buttonUrl: buttonUrlFor(tpl, vars, siteUrl(s)) });
    return c.json({ subject: mail.subject, html: mail.html });
  });

  admin.get('/notifications/:key{[a-z_]+}', (c) => {
    const key = c.req.param('key');
    if (!TEMPLATES[key]) return c.redirect('/admin/notifications', 303);
    const s = c.get('settings') || {};
    return page(c, { title: TEMPLATES[key].label, active: 'notifications', body: editView({ t: getTemplate(s, key), es: emailSettings(s), configured: isEmailConfigured(c.env) }) });
  });

  const saveTemplate = async (c, key, value) => {
    const all = parse((c.get('settings') || {}).email_templates);
    if (value === null) delete all[key]; else all[key] = value;
    await setSetting(c.env.DB, 'email_templates', JSON.stringify(all));
  };

  admin.post('/notifications/:key{[a-z_]+}', async (c) => {
    const key = c.req.param('key');
    if (!TEMPLATES[key]) return c.redirect('/admin/notifications', 303);
    const f = await c.req.parseBody();
    const d = draftOf(f);
    const t = TEMPLATES[key].d;
    // ce qui est identique au texte d'origine n'est pas gardé (une amélioration future du texte d'origine s'appliquera)
    const v = { enabled: Boolean(f.enabled) };
    for (const k of ['subject', 'heading', 'body', 'button_label']) if (d[k] !== t[k]) v[k] = d[k];
    await saveTemplate(c, key, v);
    return c.redirect(`/admin/notifications/${key}?ok=settings`, 303);
  });

  admin.post('/notifications/:key{[a-z_]+}/toggle', async (c) => {
    const key = c.req.param('key');
    if (!TEMPLATES[key]) return c.redirect('/admin/notifications', 303);
    const all = parse((c.get('settings') || {}).email_templates);
    const cur = all[key] || {};
    await saveTemplate(c, key, { ...cur, enabled: cur.enabled === false });
    return c.redirect('/admin/notifications', 303);
  });

  admin.post('/notifications/:key{[a-z_]+}/reset', async (c) => {
    const key = c.req.param('key');
    if (!TEMPLATES[key]) return c.redirect('/admin/notifications', 303);
    const cur = parse((c.get('settings') || {}).email_templates)[key] || {};
    await saveTemplate(c, key, cur.enabled === false ? { enabled: false } : null);
    return c.redirect(`/admin/notifications/${key}?ok=reset_template`, 303);
  });

  admin.post('/notifications/:key{[a-z_]+}/test', async (c) => {
    const key = c.req.param('key');
    const b = await c.req.json().catch(() => ({}));
    const to = String(b.to || '').trim().toLowerCase().slice(0, 200);
    if (!TEMPLATES[key]) return c.json({ error: 'Modèle inconnu' }, 400);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return c.json({ error: 'Adresse e-mail invalide.' }, 400);
    const r = await sendTest(c.env, key, draftOf(b), to);
    const msg = {
      sent: `E-mail de test envoyé à ${to}. Regarde aussi dans les spams s'il n'arrive pas.`,
      not_configured: 'Brevo n\'est pas encore relié : le test n\'est pas parti. L\'aperçu montre exactement ce qui sera envoyé.',
    }[r.status] || `L'envoi a échoué : ${r.error}`;
    return c.json({ status: r.status, message: msg });
  });
}

// Champs envoyés par l'éditeur (texte nettoyé)
function draftOf(f) {
  const line = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
  const out = {};
  if (f.subject != null) out.subject = line(f.subject, 200);
  if (f.heading != null) out.heading = line(f.heading, 200);
  if (f.body != null) out.body = sanitizeHtml(f.body);
  if (f.button_label != null) out.button_label = line(f.button_label, 60);
  return out;
}
