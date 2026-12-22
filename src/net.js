const TOKEN_KEY = 'caves_auth_token_v1';

export function getAuthToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAuthToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

async function apiFetch(url, options = {}) {
  const token = getAuthToken();
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

export const apiRequestCode = (email, lang) =>
  apiFetch('/api/auth/request-code', { method: 'POST', body: JSON.stringify({ email, lang }) });

export const apiVerifyCode = (payload) =>
  apiFetch('/api/auth/verify-code', { method: 'POST', body: JSON.stringify(payload) });

export const apiLogout = () => apiFetch('/api/auth/logout', { method: 'POST', body: '{}' });
export const apiGetMe = () => apiFetch('/api/me');
export const apiGetWorld = (era) => apiFetch(`/api/world/${era}`);
export const apiCreateCharacter = (name) =>
  apiFetch('/api/character/create', { method: 'POST', body: JSON.stringify({ name }) });
export const apiEvolve = () => apiFetch('/api/character/evolve', { method: 'POST', body: '{}' });
export const apiHarvest = (nodeId, mode = 'consume') =>
  apiFetch('/api/action/harvest', { method: 'POST', body: JSON.stringify({ nodeId, mode }) });
export const apiConsumeInv = (itemType) =>
  apiFetch('/api/action/consume', { method: 'POST', body: JSON.stringify({ itemType }) });
export const apiJobCrate = () => apiFetch('/api/action/job-crate', { method: 'POST', body: '{}' });
export const apiShopBuy = (itemType, mode = 'consume') =>
  apiFetch('/api/action/shop-buy', { method: 'POST', body: JSON.stringify({ itemType, mode }) });
export const apiRescue = (targetEmail, itemType) =>
  apiFetch('/api/action/rescue', { method: 'POST', body: JSON.stringify({ targetEmail, itemType }) });
export const apiTrade = (targetEmail, payload) =>
  apiFetch('/api/action/trade', { method: 'POST', body: JSON.stringify({ targetEmail, ...payload }) });
export const apiSetSeal = (sealed) =>
  apiFetch('/api/action/seal', { method: 'POST', body: JSON.stringify({ sealed: Boolean(sealed) }) });
export const apiKillPlayer = (targetEmail) =>
  apiFetch('/api/action/kill', { method: 'POST', body: JSON.stringify({ targetEmail }) });

export class MultiplayerClient {
  constructor(handlers = {}) {
    this.handlers = handlers;
    this.ws = null;
    this.id = null;
    this.connected = false;
    this.takenOver = false;
    this.lastHello = null;
    this.connect();
  }

  connect() {
    this.takenOver = false;
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${location.host}/ws`);
    this.ws = ws;

    ws.onopen = () => {
      this.connected = true;
      if (this.lastHello) this.send(this.lastHello);
    };
    ws.onmessage = (ev) => {
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
      if (msg.type === 'welcome') {
        this.id = msg.id;
        this.handlers.onPlayers?.(msg.players || []);
      } else if (msg.type === 'players_list') {
        this.handlers.onPlayers?.(msg.players || []);
      } else if (msg.type === 'player_join') {
        this.handlers.onJoin?.(msg.player);
      } else if (msg.type === 'player_move') {
        this.handlers.onMove?.(msg);
      } else if (msg.type === 'player_leave') {
        this.handlers.onLeave?.(msg.id);
      } else if (msg.type === 'chat') {
        this.handlers.onChat?.(msg);
      } else if (msg.type === 'world_snapshot') {
        this.handlers.onWorld?.(msg.snapshot);
      } else if (msg.type === 'rescued') {
        this.handlers.onRescued?.(msg);
      } else if (msg.type === 'trade_received') {
        this.handlers.onTrade?.(msg);
      } else if (msg.type === 'character_died') {
        this.handlers.onDied?.(msg.record);
      } else if (msg.type === 'session_taken_over') {
        this.takenOver = true;
        this.handlers.onTakenOver?.();
      }
    };
    ws.onclose = (ev) => {
      this.connected = false;
      if (this.takenOver || ev.code === 4001) return;
      setTimeout(() => this.connect(), 2500);
    };
  }

  send(obj) {
    if (this.ws && this.ws.readyState === 1) {
      this.ws.send(JSON.stringify(obj));
    }
  }

  sendHello(payload) {
    this.lastHello = { type: 'hello', token: getAuthToken(), ...payload };
    this.send(this.lastHello);
  }

  sendMove(x, z, yaw, y = 0) {
    this.send({ type: 'move', x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), yaw: +yaw.toFixed(2) });
  }

  sendChat(text) {
    this.send({ type: 'chat', text });
  }
}
