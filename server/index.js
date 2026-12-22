import fs from 'fs';
import path from 'path';
import http from 'http';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import express from 'express';
import nodemailer from 'nodemailer';
import { WebSocketServer } from 'ws';
import { SurvivalStore, SHOP_PRICES, JOB_PAY_PER_CRATE, EVOLVE_DAYS } from './store.js';
import { NotiChatHub, mountNotiChatRoutes } from './notichat.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

// Lightweight .env loader
const envFile = path.join(ROOT_DIR, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  }
}

const PORT = Number(process.env.PORT || 3131);
const HOST = process.env.HOST || '127.0.0.1';
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT_DIR, 'data');
const APP_URL = (process.env.APP_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const MAIL_FROM = (process.env.MAIL_FROM || 'Caves <noreply@roncka.sk>').replace(/³/g, '3');

let mailTransporter = null;
if (process.env.SMTP_HOST) {
  const smtpPort = Number(process.env.SMTP_PORT || 465);
  const smtpSecure = process.env.SMTP_SECURE !== undefined
    ? !['0', 'false', 'no'].includes(String(process.env.SMTP_SECURE).trim().toLowerCase())
    : smtpPort === 465;
  mailTransporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: smtpPort,
    secure: smtpSecure,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || '' }
      : undefined,
    tls: { rejectUnauthorized: false }
  });
}

const store = new SurvivalStore(DATA_DIR);

// In-memory email verification codes (15 min TTL)
const CODE_TTL_MS = 15 * 60 * 1000;
const pendingByEmail = new Map();
const pendingByMagic = new Map();

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function sendTransactionalMail(to, subject, text, html) {
  if (!mailTransporter) {
    console.log(`[DEV MAIL] To: ${to} | Subject: ${subject}\n${text}`);
    return { sent: false };
  }
  try {
    const info = await mailTransporter.sendMail({
      from: MAIL_FROM,
      replyTo: 'noreply@roncka.sk',
      to,
      subject,
      text,
      html
    });
    console.log(`[MAIL] Sent to ${to} (${subject}) msgId=${info.messageId}`);
    return { sent: true };
  } catch (err) {
    console.error(`[MAIL] Failed to ${to}:`, err.message);
    return { sent: false, error: err.message };
  }
}

async function notifyDeathByEmail(email, record) {
  const causeSk =
    record.causeOfDeath === 'thirst'
      ? 'smäd (nepil si 24 hodín)'
      : record.causeOfDeath === 'killed'
        ? `zabitie hráčom ${record.killedBy || 'neznámy'} (jaskyňa nebola zavretá kameňom)`
        : 'hlad (nejedol si 48 hodín)';
  const eraSk = record.eraReached === 'modern' ? 'Moderná doba' : 'Pravek';
  const fallNote = record.fellFromModern
    ? '\n\nKeďže si zomrel v Modernej dobe, tvoj ďalší život začína opäť v Praveku.'
    : '';
  const subject = `Caves: Tvoja postava ${record.name} zomrela`;
  const text = `Tvoja postava "${record.name}" zomrela na ${causeSk}.\nDoba: ${eraSk}\nPrežité dni: ${record.daysSurvived}\n\nPostava bola navždy zapísaná do tvojej Histórie životov.${fallNote}\n\nZačni nový život: ${APP_URL}`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:480px;padding:20px;background:#ffffff;color:#0f172a;border:1px solid #e2e8f0;border-radius:12px;">
    <h2 style="margin:0 0 10px;color:#dc2626;">Tvoja postava ${escapeHtml(record.name)} zomrela</h2>
    <p>Príčina smrti: <strong>${escapeHtml(causeSk)}</strong></p>
    <p>Doba: <strong>${escapeHtml(eraSk)}</strong> · Prežité dni: <strong>${record.daysSurvived}</strong></p>
    <p>Postava je navždy zapísaná v tvojej <strong>Histórii životov</strong>.</p>
    ${record.fellFromModern ? '<p style="color:#b45309;"><strong>Pád do Praveku:</strong> Tvoja ďalšia postava začína znova v jaskyni.</p>' : ''}
    <p><a href="${APP_URL}" style="display:inline-block;padding:10px 18px;background:#0284c7;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;">Založiť novú postavu</a></p>
  </div>`;
  await sendTransactionalMail(email, subject, text, html);
}

async function notifyRescueByEmail(rescue) {
  const itemSk = rescue.itemType === 'water' ? 'vodu (časovač 24 h obnovený)' : 'jedlo (časovač 48 h obnovený)';
  const subject = `Caves: ${rescue.fromName} zachranil tvoju postavu ${rescue.toName}!`;
  const text = `${rescue.fromName} ti položil pred vchod ${itemSk} a zachránil tvoju postavu "${rescue.toName}"!\n\nOtvor hru: ${APP_URL}`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:480px;padding:20px;background:#ffffff;color:#0f172a;border:1px solid #e2e8f0;border-radius:12px;">
    <h2 style="margin:0 0 10px;color:#16a34a;">Kamoš ťa zachránil!</h2>
    <p><strong>${escapeHtml(rescue.fromName)}</strong> ti položil pred vchod ${escapeHtml(itemSk)} a zachránil tvoju postavu <strong>${escapeHtml(rescue.toName)}</strong>.</p>
    <p><a href="${APP_URL}" style="display:inline-block;padding:10px 18px;background:#16a34a;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;">Otvoriť Caves</a></p>
  </div>`;
  await sendTransactionalMail(rescue.toEmail, subject, text, html);
}

const app = express();
app.use(express.json({ limit: '1mb' }));

function getBearer(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return '';
}

function requireUser(req, res, next) {
  const sess = store.getSession(getBearer(req));
  if (!sess) return res.status(401).json({ error: 'unauthorized' });
  // Check death on every authenticated request
  const died = store.checkUserDeath(sess.user, Date.now());
  if (died) {
    store.save();
    notifyDeathByEmail(died.email, died.record).catch(() => {});
  }
  req.session = sess;
  req.user = sess.user;
  next();
}

function serializeUser(user, expiresAt = null) {
  return {
    email: user.email,
    slotIndex: user.slotIndex,
    canSwitchEraFreely: store.canFreeSwitchEra(user.email),
    character: store.getCharacterVitals(user.character),
    lifeHistory: user.lifeHistory || [],
    expiresAt,
    config: {
      shopPrices: SHOP_PRICES,
      jobPay: JOB_PAY_PER_CRATE,
      evolveDays: EVOLVE_DAYS
    }
  };
}

// ---------- Health & World ----------
app.get('/api/health', (_req, res) => {
  const users = Object.values(store.db.users);
  const living = users.filter((u) => u.character);
  res.json({
    ok: true,
    onlinePlayers: clients.size,
    livingCharacters: living.length,
    eraCounts: {
      prehistoric: living.filter((u) => u.character.era === 'prehistoric').length,
      modern: living.filter((u) => u.character.era === 'modern').length
    }
  });
});

app.get('/api/world/:era', (req, res) => {
  const era = req.params.era === 'modern' ? 'modern' : 'prehistoric';
  res.json(store.getCourtyardSnapshot(era));
});

// ---------- Auth (Email OTP + Magic Link, 5h session) ----------
app.post('/api/auth/request-code', async (req, res) => {
  const email = store.normalizeEmail(req.body?.email);
  const lang = req.body?.lang === 'en' ? 'en' : 'sk';
  if (!email || !email.includes('@') || email.length > 160) {
    return res.status(400).json({ error: 'invalid_email' });
  }
  const prev = pendingByEmail.get(email);
  if (prev) pendingByMagic.delete(prev.magicToken);

  const code = String(crypto.randomInt(100000, 1000000));
  const magicToken = crypto.randomBytes(24).toString('hex');
  pendingByEmail.set(email, { email, code, magicToken, expiresAt: Date.now() + CODE_TTL_MS });
  pendingByMagic.set(magicToken, email);

  const loginLink = `${APP_URL}/?loginToken=${magicToken}`;
  const subject = lang === 'en' ? `Caves login code: ${code}` : `Caves prihlasovaci kod: ${code}`;
  const text =
    lang === 'en'
      ? `Your Caves survival login code is: ${code}\n\nOr sign in directly:\n${loginLink}\n\nCode valid for 15 minutes.`
      : `Tvoj overovaci kod do hry Caves je: ${code}\n\nAlebo sa prihlas jednym klikom:\n${loginLink}\n\nKod plati 15 minut.`;
  const html =
    lang === 'en'
      ? `<div style="font-family:Arial,sans-serif;max-width:460px;padding:20px;background:#ffffff;color:#0f172a;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="margin:0 0 10px;color:#0284c7;">Caves Survival</h2>
          <p>Your login code:</p>
          <div style="font-size:32px;font-weight:700;letter-spacing:6px;margin:14px 0;color:#0f172a;">${code}</div>
          <p><a href="${loginLink}" style="display:inline-block;padding:10px 18px;background:#0284c7;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;">Sign in to Caves</a></p>
          <p style="font-size:12px;color:#64748b;">Valid for 15 minutes. Session lasts 5 hours.</p>
        </div>`
      : `<div style="font-family:Arial,sans-serif;max-width:460px;padding:20px;background:#ffffff;color:#0f172a;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="margin:0 0 10px;color:#0284c7;">Caves Survival</h2>
          <p>Tvoj overovaci kod na prihlasenie:</p>
          <div style="font-size:32px;font-weight:700;letter-spacing:6px;margin:14px 0;color:#0f172a;">${code}</div>
          <p><a href="${loginLink}" style="display:inline-block;padding:10px 18px;background:#0284c7;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;">Prihlasit sa do Caves</a></p>
          <p style="font-size:12px;color:#64748b;">Kod plati 15 minut. Relacia trva 5 hodin.</p>
        </div>`;

  const mailRes = await sendTransactionalMail(email, subject, text, html);
  if (mailTransporter && !mailRes.sent) {
    return res.status(502).json({ error: 'email_send_failed' });
  }
  res.json({
    ok: true,
    sent: mailRes.sent,
    devCode: !mailTransporter && process.env.NODE_ENV !== 'production' ? code : undefined
  });
});

app.post('/api/auth/verify-code', (req, res) => {
  const magicToken = String(req.body?.magicToken || '').trim();
  const code = String(req.body?.code || '').trim();
  let email = store.normalizeEmail(req.body?.email);
  if (magicToken) email = pendingByMagic.get(magicToken) || '';

  const entry = email ? pendingByEmail.get(email) : null;
  if (!entry || entry.expiresAt <= Date.now()) {
    if (entry) {
      pendingByEmail.delete(email);
      pendingByMagic.delete(entry.magicToken);
    }
    return res.status(400).json({ error: 'code_expired' });
  }
  const ok = magicToken ? entry.magicToken === magicToken : entry.code === code;
  if (!ok) return res.status(400).json({ error: 'invalid_code' });

  pendingByEmail.delete(email);
  pendingByMagic.delete(entry.magicToken);

  const user = store.ensureUser(email);
  const died = store.checkUserDeath(user, Date.now());
  if (died) {
    store.save();
    notifyDeathByEmail(died.email, died.record).catch(() => {});
  }
  const session = store.createSession(user.email);
  res.json({ token: session.token, expiresAt: session.expiresAt, user: serializeUser(user, session.expiresAt) });
});

app.post('/api/auth/logout', (req, res) => {
  store.deleteSession(getBearer(req));
  res.json({ ok: true });
});

app.get('/api/me', requireUser, (req, res) => {
  res.json({ user: serializeUser(req.user, req.session.expiresAt) });
});

// ---------- Character & Survival Actions ----------
app.post('/api/character/create', requireUser, (req, res) => {
  const out = store.createCharacter(req.user.email, req.body?.name);
  if (out.error) return res.status(400).json(out);
  broadcastWorld('prehistoric');
  res.json({ ok: true, user: serializeUser(req.user, req.session.expiresAt) });
});

app.post('/api/character/evolve', requireUser, (req, res) => {
  const out = store.evolveToModern(req.user.email);
  if (out.error) return res.status(400).json(out);
  broadcastWorld('prehistoric');
  broadcastWorld('modern');
  res.json({ ok: true, user: serializeUser(req.user, req.session.expiresAt) });
});

app.post('/api/action/harvest', requireUser, (req, res) => {
  const { nodeId, mode } = req.body || {};
  const out = store.harvestResource(req.user.email, nodeId, mode === 'pack' ? 'pack' : 'consume');
  if (out.error) return res.status(400).json(out);
  broadcastWorld(out.node.era);
  res.json({ ok: true, node: out.node, user: serializeUser(req.user, req.session.expiresAt) });
});

app.post('/api/action/consume', requireUser, (req, res) => {
  const out = store.consumeInventory(req.user.email, req.body?.itemType);
  if (out.error) return res.status(400).json(out);
  broadcastWorld(req.user.character.era);
  res.json({ ok: true, user: serializeUser(req.user, req.session.expiresAt) });
});

app.post('/api/action/job-crate', requireUser, (req, res) => {
  const out = store.completeJobCrate(req.user.email);
  if (out.error) return res.status(400).json(out);
  res.json({ ok: true, earned: out.earned, user: serializeUser(req.user, req.session.expiresAt) });
});

app.post('/api/action/shop-buy', requireUser, (req, res) => {
  const { itemType, mode } = req.body || {};
  const out = store.buyFromShop(req.user.email, itemType, mode === 'pack' ? 'pack' : 'consume');
  if (out.error) return res.status(400).json(out);
  broadcastWorld('modern');
  res.json({ ok: true, spent: out.spent, user: serializeUser(req.user, req.session.expiresAt) });
});

app.post('/api/action/rescue', requireUser, async (req, res) => {
  const { targetEmail, itemType } = req.body || {};
  const out = store.rescuePlayer(req.user.email, targetEmail, itemType);
  if (out.error) return res.status(400).json(out);
  broadcastWorld(out.rescue.era);
  notifyRescueByEmail(out.rescue).catch(() => {});
  // Live push to rescued player if online
  for (const c of clients.values()) {
    if (c.email === out.rescue.toEmail && c.ws.readyState === 1) {
      c.ws.send(JSON.stringify({ type: 'rescued', rescue: out.rescue, character: out.targetCharacter }));
    }
  }
  res.json({ ok: true, rescue: out.rescue, user: serializeUser(req.user, req.session.expiresAt) });
});

app.post('/api/action/trade', requireUser, (req, res) => {
  const { targetEmail, water, food, money } = req.body || {};
  const out = store.tradeToPlayer(req.user.email, targetEmail, { water, food, money });
  if (out.error) return res.status(400).json(out);
  for (const c of clients.values()) {
    if (c.email === store.normalizeEmail(targetEmail) && c.ws.readyState === 1) {
      c.ws.send(JSON.stringify({ type: 'trade_received', transfer: out.transfer, character: out.recipientCharacter }));
    }
  }
  res.json({ ok: true, transfer: out.transfer, user: serializeUser(req.user, req.session.expiresAt) });
});

app.post('/api/action/seal', requireUser, (req, res) => {
  const sealed = Boolean(req.body?.sealed);
  const result = store.setCaveSealed(req.user.email, sealed);
  if (result.error) return res.status(400).json(result);
  const era = req.user.character?.era || 'prehistoric';
  broadcastWorld(era);
  res.json({ ok: true, sealed: result.sealed, user: serializeUser(req.user) });
});

app.post('/api/action/kill', requireUser, async (req, res) => {
  const { targetEmail } = req.body || {};
  const result = store.killPlayer(req.user.email, targetEmail);
  if (result.error) return res.status(400).json(result);
  const era = req.user.character?.era || 'prehistoric';
  broadcastWorld(era);
  notifyDeathByEmail(result.victimEmail, result.record).catch(() => {});
  for (const c of clients.values()) {
    if (c.email === result.victimEmail && c.ws.readyState === 1) {
      c.ws.send(JSON.stringify({ type: 'character_died', record: result.record }));
    }
  }
  res.json({ ok: true, record: result.record, user: serializeUser(req.user) });
});

// ---------- Universal NotiChat API (used by Caves + any future app) ----------
const notiHub = new NotiChatHub({
  apiKey: process.env.NOTICHAT_API_KEY || '',
  onOutgoingMessage: (msg) => {
    if (msg.channelId === 'caves:courtyard') {
      broadcast({ type: 'chat', id: 'notichat', sender: msg.sender, text: msg.text, x: 0, z: 0, era: 'prehistoric' }, null, 'prehistoric');
    } else if (msg.channelId === 'caves:modern') {
      broadcast({ type: 'chat', id: 'notichat', sender: msg.sender, text: msg.text, x: 0, z: 0, era: 'modern' }, null, 'modern');
    } else if (msg.channelId.startsWith('caves:player:')) {
      const targetName = msg.channelId.slice('caves:player:'.length);
      for (const c of clients.values()) {
        if (c.name === targetName && c.ws.readyState === 1) {
          c.ws.send(JSON.stringify({ type: 'chat', id: 'notichat', sender: `${msg.sender} (DM)`, text: msg.text, x: 0, z: 0, era: c.era }));
        }
      }
    }
  }
});

function syncCavesNotiContacts() {
  notiHub.upsertChannel({ id: 'caves:courtyard', appId: 'caves', label: 'Caves — Dvor (Pravek)' });
  notiHub.upsertChannel({ id: 'caves:modern', appId: 'caves', label: 'Caves — Moderná doba' });
  for (const u of Object.values(store.db.users || {})) {
    if (u?.character?.name) {
      notiHub.upsertChannel({
        id: `caves:player:${u.character.name}`,
        appId: 'caves',
        label: `Caves: ${u.character.name}`
      });
    }
  }
}
syncCavesNotiContacts();
mountNotiChatRoutes(app, notiHub);

// Serve built frontend in production
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

// ---------- WebSocket Real-Time Multiplayer + NotiChat Stream ----------
const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });
const notiWss = new WebSocketServer({ noServer: true });
const clients = new Map();

server.on('upgrade', (req, socket, head) => {
  const pathname = new URL(req.url || '/', 'http://localhost').pathname;
  if (pathname === '/ws/notichat') {
    if (!notiHub.isAuthorized(req)) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }
    notiWss.handleUpgrade(req, socket, head, (ws) => {
      syncCavesNotiContacts();
      notiHub.attachWebSocketClient(ws);
    });
  } else if (pathname === '/ws') {
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  } else {
    socket.destroy();
  }
});

function broadcast(payload, excludeId = null, eraFilter = null) {
  const msg = JSON.stringify(payload);
  for (const [id, c] of clients.entries()) {
    if (id === excludeId) continue;
    if (eraFilter && c.era !== eraFilter) continue;
    if (c.ws.readyState === 1) c.ws.send(msg);
  }
}

function broadcastWorld(era) {
  broadcast({ type: 'world_snapshot', snapshot: store.getCourtyardSnapshot(era) }, null, era);
}

wss.on('connection', (ws) => {
  const id = 'p-' + crypto.randomBytes(4).toString('hex');
  const client = {
    id,
    ws,
    email: null,
    name: 'Fly',
    era: 'prehistoric',
    isSpectator: true,
    x: 0,
    y: 1.5,
    z: 0,
    yaw: 0
  };
  clients.set(id, client);

  const pubPlayer = (c) => ({
    id: c.id,
    name: c.name,
    email: c.email,
    era: c.era,
    isSpectator: Boolean(c.isSpectator),
    x: c.x,
    y: c.y,
    z: c.z,
    yaw: c.yaw
  });

  ws.send(
    JSON.stringify({
      type: 'welcome',
      id,
      players: [...clients.values()]
        .filter((c) => c.id !== id && c.era === client.era)
        .map(pubPlayer)
    })
  );

  ws.on('message', (raw) => {
    let data;
    try {
      data = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (data.type === 'hello') {
      const sess = data.token ? store.getSession(data.token) : null;
      const hasChar = Boolean(sess?.user?.character);
      client.email = sess ? sess.email : null;
      client.isSpectator = !hasChar;
      client.name = hasChar
        ? String(sess.user.character.name).slice(0, 28)
        : String(data.name || 'Fly').slice(0, 28);
      client.era = data.era === 'modern' ? 'modern' : 'prehistoric';
      client.x = Number(data.x) || 0;
      client.y = Number.isFinite(Number(data.y)) ? Number(data.y) : (client.isSpectator ? 1.5 : 0);
      client.z = Number(data.z) || 0;
      client.yaw = Number(data.yaw) || 0;

      // Enforce strictly ONE live avatar per account across all browsers/devices
      if (client.email) {
        for (const [otherId, other] of [...clients.entries()]) {
          if (otherId !== id && other.email === client.email) {
            clients.delete(otherId);
            broadcast({ type: 'player_leave', id: otherId }, otherId);
            try {
              if (other.ws.readyState === 1) {
                other.ws.send(JSON.stringify({ type: 'session_taken_over' }));
              }
              other.ws.close(4001, 'taken_over');
            } catch {
              // ignore
            }
          }
        }
      }

      ws.send(
        JSON.stringify({
          type: 'players_list',
          players: [...clients.values()]
            .filter((c) => c.id !== id && c.era === client.era && (!client.email || c.email !== client.email))
            .map(pubPlayer)
        })
      );
      broadcast(
        {
          type: 'player_join',
          player: pubPlayer(client)
        },
        id,
        client.era
      );
    } else if (data.type === 'move') {
      client.x = Number(data.x) || 0;
      client.y = Number.isFinite(Number(data.y)) ? Number(data.y) : (client.isSpectator ? 1.5 : 0);
      client.z = Number(data.z) || 0;
      client.yaw = Number(data.yaw) || 0;
      broadcast({ type: 'player_move', id, x: client.x, y: client.y, z: client.z, yaw: client.yaw, isSpectator: client.isSpectator }, id, client.era);
    } else if (data.type === 'chat') {
      const text = String(data.text || '').trim().slice(0, 160);
      if (!text) return;
      broadcast(
        { type: 'chat', id, sender: client.name, text, x: client.x, z: client.z, era: client.era },
        null,
        client.era
      );
      notiHub.pushMessage({
        channelId: client.era === 'modern' ? 'caves:modern' : 'caves:courtyard',
        appId: 'caves',
        sender: client.name,
        text,
        direction: 'in',
        source: 'caves'
      }).catch(() => {});
    }
  });

  ws.on('close', () => {
    clients.delete(id);
    broadcast({ type: 'player_leave', id }, id);
  });
});

// Background survival death sweep & resource regen every 60s
setInterval(() => {
  const now = Date.now();
  store.regenResources(now);
  const deaths = store.checkAllDeaths(now);
  for (const d of deaths) {
    console.log(`[DEATH] ${d.email} (${d.record.name}) died of ${d.record.causeOfDeath} after ${d.record.daysSurvived}d`);
    notifyDeathByEmail(d.email, d.record).catch(() => {});
    for (const c of clients.values()) {
      if (c.email === d.email && c.ws.readyState === 1) {
        c.ws.send(JSON.stringify({ type: 'character_died', record: d.record }));
      }
    }
  }
  if (deaths.length > 0) {
    broadcastWorld('prehistoric');
    broadcastWorld('modern');
  }
}, 60 * 1000);

server.listen(PORT, HOST, () => {
  console.log(`Caves survival server listening on http://${HOST}:${PORT}`);
});
