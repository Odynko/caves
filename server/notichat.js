import crypto from 'crypto';

/**
 * Reusable Notification-Chat Hub.
 * Works standalone (server/index.js) OR embedded into any Express + WebSocket app (e.g. Caves).
 */
export class NotiChatHub {
  constructor(options = {}) {
    this.apiKey = options.apiKey || process.env.NOTICHAT_API_KEY || '';
    this.onOutgoingMessage = options.onOutgoingMessage || null;
    this.maxMessagesPerChannel = options.maxMessagesPerChannel || 40;
    this.channels = new Map(); // channelId -> { id, appId, label, webhookUrl, lastText, lastSender, updatedAt, unread }
    this.messages = new Map(); // channelId -> Array<{ id, channelId, appId, sender, text, direction, createdAt }>
    this.clients = new Set(); // WebSocket clients subscribed to /ws/notichat
  }

  isAuthorized(req) {
    if (!this.apiKey) return true;
    const headerKey =
      req.headers?.['x-notichat-key'] ||
      String(req.headers?.authorization || '').replace(/^Bearer\s+/i, '').trim();
    const url = new URL(req.url || '/', 'http://localhost');
    const queryKey = url.searchParams.get('token') || url.searchParams.get('key') || '';
    return headerKey === this.apiKey || queryKey === this.apiKey;
  }

  upsertChannel({ id, channelId, appId = 'default', label, webhookUrl = '' }) {
    const cid = String(id || channelId || '').trim();
    if (!cid) return null;
    const existing = this.channels.get(cid);
    const ch = existing || {
      id: cid,
      appId: String(appId || 'default'),
      label: String(label || cid),
      webhookUrl: String(webhookUrl || ''),
      lastText: '',
      lastSender: '',
      updatedAt: Date.now(),
      unread: 0
    };
    if (label) ch.label = String(label);
    if (appId) ch.appId = String(appId);
    if (webhookUrl) ch.webhookUrl = String(webhookUrl);
    this.channels.set(cid, ch);
    if (!this.messages.has(cid)) this.messages.set(cid, []);
    return ch;
  }

  listChannels(appId = '') {
    let list = Array.from(this.channels.values());
    if (appId) list = list.filter((c) => c.appId === appId);
    return list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }

  getMessages(channelId, limit = 20) {
    const list = this.messages.get(String(channelId || '')) || [];
    return list.slice(-Math.max(1, Math.min(100, Number(limit) || 20)));
  }

  markRead(channelId) {
    const ch = this.channels.get(String(channelId || ''));
    if (ch) {
      ch.unread = 0;
      this.broadcast({ type: 'notichat_channels', channels: this.listChannels() });
    }
    return ch || null;
  }

  async pushMessage({ channelId, appId = 'default', label, sender = 'System', text, direction = 'in', source = 'api' }) {
    const cleanText = String(text || '').trim().slice(0, 300);
    if (!cleanText) return { error: 'empty_text' };
    const cid = String(channelId || '').trim();
    if (!cid) return { error: 'missing_channel' };

    const ch = this.upsertChannel({ id: cid, appId, label: label || cid });
    const msg = {
      id: crypto.randomUUID(),
      channelId: cid,
      appId: ch.appId,
      sender: String(sender || 'User').trim().slice(0, 40),
      text: cleanText,
      direction: direction === 'out' ? 'out' : 'in',
      source,
      createdAt: Date.now()
    };

    const arr = this.messages.get(cid) || [];
    arr.push(msg);
    if (arr.length > this.maxMessagesPerChannel) {
      arr.splice(0, arr.length - this.maxMessagesPerChannel);
    }
    this.messages.set(cid, arr);

    ch.lastSender = msg.sender;
    ch.lastText = msg.text;
    ch.updatedAt = msg.createdAt;
    if (msg.direction === 'in') {
      ch.unread = (ch.unread || 0) + 1;
    } else {
      ch.unread = 0;
    }

    this.broadcast({
      type: 'notichat_message',
      channel: ch,
      message: msg,
      channels: this.listChannels()
    });

    // Relay outgoing notification replies back to the host app or external webhook!
    if (msg.direction === 'out') {
      if (typeof this.onOutgoingMessage === 'function') {
        try {
          await this.onOutgoingMessage(msg, ch);
        } catch (err) {
          console.error('[NotiChat] onOutgoingMessage error:', err?.message || err);
        }
      }
      if (ch.webhookUrl && /^https?:\/\//i.test(ch.webhookUrl)) {
        fetch(ch.webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(msg)
        }).catch((err) => {
          console.error('[NotiChat] webhook error:', err?.message || err);
        });
      }
    }

    return { ok: true, channel: ch, message: msg };
  }

  attachWebSocketClient(ws) {
    this.clients.add(ws);
    try {
      ws.send(
        JSON.stringify({
          type: 'notichat_sync',
          channels: this.listChannels()
        })
      );
    } catch {}

    ws.on('message', async (raw) => {
      let data;
      try {
        data = JSON.parse(String(raw));
      } catch {
        return;
      }
      if (data.type === 'notichat_send') {
        await this.pushMessage({
          channelId: data.channelId,
          appId: data.appId || 'default',
          sender: data.sender || 'Mobile',
          text: data.text,
          direction: 'out',
          source: 'notification'
        });
      } else if (data.type === 'notichat_read') {
        this.markRead(data.channelId);
      } else if (data.type === 'ping') {
        try {
          ws.send(JSON.stringify({ type: 'pong', ts: Date.now() }));
        } catch {}
      }
    });

    ws.on('close', () => {
      this.clients.delete(ws);
    });
  }

  broadcast(payload) {
    const raw = JSON.stringify(payload);
    for (const ws of this.clients) {
      if (ws.readyState === 1) {
        try {
          ws.send(raw);
        } catch {}
      }
    }
  }
}

/**
 * Mounts universal NotiChat REST endpoints on any Express app under `/api/notichat/*`.
 */
export function mountNotiChatRoutes(app, hub) {
  const auth = (req, res, next) => {
    if (!hub.isAuthorized(req)) {
      return res.status(401).json({ error: 'unauthorized' });
    }
    next();
  };

  app.get('/api/notichat/health', (_req, res) => {
    res.json({
      ok: true,
      channels: hub.channels.size,
      connectedClients: hub.clients.size
    });
  });

  app.get('/api/notichat/channels', auth, (req, res) => {
    const appId = String(req.query.appId || '').trim();
    res.json({ ok: true, channels: hub.listChannels(appId) });
  });

  app.post('/api/notichat/channels', auth, (req, res) => {
    const ch = hub.upsertChannel(req.body || {});
    if (!ch) return res.status(400).json({ error: 'missing_channel_id' });
    hub.broadcast({ type: 'notichat_channels', channels: hub.listChannels() });
    res.json({ ok: true, channel: ch });
  });

  app.get('/api/notichat/messages', auth, (req, res) => {
    const channelId = String(req.query.channelId || '').trim();
    if (!channelId) return res.status(400).json({ error: 'missing_channel_id' });
    const limit = Number(req.query.limit || 20);
    res.json({ ok: true, messages: hub.getMessages(channelId, limit) });
  });

  app.post('/api/notichat/messages', auth, async (req, res) => {
    const result = await hub.pushMessage(req.body || {});
    if (result.error) return res.status(400).json(result);
    res.json(result);
  });

  app.post('/api/notichat/read', auth, (req, res) => {
    const ch = hub.markRead(req.body?.channelId);
    res.json({ ok: true, channel: ch });
  });
}
