import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export const WATER_DEADLINE_MS = 24 * 60 * 60 * 1000; // 24 hours
export const FOOD_DEADLINE_MS = 48 * 60 * 60 * 1000;  // 48 hours
export const SESSION_TTL_MS = 5 * 60 * 60 * 1000;     // 5 hours
export const EVOLVE_DAYS = Math.max(1, Number(process.env.EVOLVE_DAYS) || 6);
const FREE_ERA_SWITCH_EMAILS = new Set(['karo7a@gmail.com']);
export const MIN_RING_SLOTS = 8;
export const SLOT_ARC_METERS = 6.8;

export function computeRingMetrics(dwellings = []) {
  const maxSlot = dwellings.reduce((m, d) => Math.max(m, Number(d.slotIndex) || 0), -1);
  const slotCount = Math.max(MIN_RING_SLOTS, dwellings.length + 3, maxSlot + 2);
  const courtyardRadius = Math.max(17, Number(((slotCount * SLOT_ARC_METERS) / (2 * Math.PI)).toFixed(2)));
  return { slotCount, courtyardRadius };
}

export const SHOP_PRICES = {
  water: 5,
  food: 10
};
export const JOB_PAY_PER_CRATE = 4;
export const MAX_INV_TOTAL = 2;

const DEFAULT_RESOURCES = [
  // Prehistoric courtyard scarce resources (1A)
  { id: 'oasis', era: 'prehistoric', kind: 'water', labelSk: 'Oáza (prameň)', labelEn: 'Oasis Spring', count: 12, max: 12, regenMs: 20 * 60 * 1000, lastRegenAt: Date.now() },
  { id: 'tree-1', era: 'prehistoric', kind: 'food', labelSk: 'Ovocný strom (sever)', labelEn: 'Fruit Tree (North)', count: 5, max: 5, regenMs: 45 * 60 * 1000, lastRegenAt: Date.now() },
  { id: 'tree-2', era: 'prehistoric', kind: 'food', labelSk: 'Ovocný strom (východ)', labelEn: 'Fruit Tree (East)', count: 5, max: 5, regenMs: 45 * 60 * 1000, lastRegenAt: Date.now() },
  { id: 'tree-3', era: 'prehistoric', kind: 'food', labelSk: 'Ovocný strom (západ)', labelEn: 'Fruit Tree (West)', count: 5, max: 5, regenMs: 45 * 60 * 1000, lastRegenAt: Date.now() },
  { id: 'carcass-1', era: 'prehistoric', kind: 'food', labelSk: 'Zdochlina', labelEn: 'Carcass', count: 6, max: 6, regenMs: 60 * 60 * 1000, lastRegenAt: Date.now() },

  // Modern courtyard scarce scavenge barrels (1A)
  { id: 'barrel-1', era: 'modern', kind: 'food', labelSk: 'Sud #1 (zvyšky jedla)', labelEn: 'Barrel #1 (Food scraps)', count: 3, max: 3, regenMs: 90 * 60 * 1000, lastRegenAt: Date.now() },
  { id: 'barrel-2', era: 'modern', kind: 'water', labelSk: 'Sud #2 (fľaše vody)', labelEn: 'Barrel #2 (Water bottles)', count: 3, max: 3, regenMs: 75 * 60 * 1000, lastRegenAt: Date.now() },
  { id: 'barrel-3', era: 'modern', kind: 'food', labelSk: 'Sud #3 (konzervy)', labelEn: 'Barrel #3 (Canned food)', count: 2, max: 3, regenMs: 90 * 60 * 1000, lastRegenAt: Date.now() },
  { id: 'barrel-4', era: 'modern', kind: 'water', labelSk: 'Sud #4 (dažďová voda)', labelEn: 'Barrel #4 (Rainwater)', count: 2, max: 3, regenMs: 75 * 60 * 1000, lastRegenAt: Date.now() }
];

export class SurvivalStore {
  constructor(dataDir) {
    this.dataDir = dataDir;
    this.filePath = path.join(dataDir, 'db.json');
    fs.mkdirSync(dataDir, { recursive: true });
    this.db = this.load();
    this.ensureResources();
  }

  load() {
    try {
      if (fs.existsSync(this.filePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
        return {
          users: parsed.users || {},
          sessions: parsed.sessions || {},
          resources: parsed.resources || {},
          rescues: parsed.rescues || []
        };
      }
    } catch (err) {
      console.error('Failed to load survival DB:', err.message);
    }
    return { users: {}, sessions: {}, resources: {}, rescues: [] };
  }

  save() {
    const tmp = this.filePath + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.db, null, 2));
    fs.renameSync(tmp, this.filePath);
  }

  ensureResources() {
    let changed = false;
    const now = Date.now();
    for (const def of DEFAULT_RESOURCES) {
      if (!this.db.resources[def.id]) {
        this.db.resources[def.id] = { ...def, lastRegenAt: now };
        changed = true;
      }
    }
    if (changed) this.save();
  }

  normalizeEmail(email) {
    return String(email || '').trim().toLowerCase();
  }

  canFreeSwitchEra(email) {
    return FREE_ERA_SWITCH_EMAILS.has(this.normalizeEmail(email));
  }

  allocateSlot() {
    const used = new Set(Object.values(this.db.users).map((u) => u.slotIndex));
    let i = 0;
    while (used.has(i)) i++;
    return i;
  }

  ensureUser(email) {
    const clean = this.normalizeEmail(email);
    if (!clean || !clean.includes('@')) return null;
    if (!this.db.users[clean]) {
      this.db.users[clean] = {
        email: clean,
        createdAt: Date.now(),
        slotIndex: this.allocateSlot(),
        character: null,
        lifeHistory: [],
        notifications: []
      };
      this.save();
    }
    return this.db.users[clean];
  }

  createSession(email) {
    const clean = this.normalizeEmail(email);
    const token = crypto.randomBytes(24).toString('hex');
    const expiresAt = Date.now() + SESSION_TTL_MS;
    this.db.sessions[token] = { email: clean, expiresAt };
    // Prune expired sessions
    const now = Date.now();
    for (const [k, s] of Object.entries(this.db.sessions)) {
      if (!s || s.expiresAt <= now) delete this.db.sessions[k];
    }
    this.save();
    return { token, expiresAt };
  }

  getSession(token) {
    if (!token) return null;
    const s = this.db.sessions[token];
    if (!s) return null;
    if (s.expiresAt <= Date.now()) {
      delete this.db.sessions[token];
      this.save();
      return null;
    }
    const user = this.db.users[s.email];
    if (!user) return null;
    return { token, email: s.email, expiresAt: s.expiresAt, user };
  }

  deleteSession(token) {
    if (token && this.db.sessions[token]) {
      delete this.db.sessions[token];
      this.save();
    }
  }

  getCharacterVitals(char, now = Date.now()) {
    if (!char) return null;
    const waterLeftMs = Math.max(0, char.lastDrinkAt + WATER_DEADLINE_MS - now);
    const foodLeftMs = Math.max(0, char.lastEatAt + FOOD_DEADLINE_MS - now);
    const aliveMs = Math.max(0, now - char.bornAt);
    const daysSurvived = +(aliveMs / (24 * 60 * 60 * 1000)).toFixed(2);
    const minLeftMs = Math.min(waterLeftMs, foodLeftMs);
    let status = 'ok';
    if (waterLeftMs <= 0 || foodLeftMs <= 0) status = 'dead';
    else if (minLeftMs <= 3 * 60 * 60 * 1000) status = 'critical';
    else if (minLeftMs <= 6 * 60 * 60 * 1000) status = 'warning';

    return {
      ...char,
      waterLeftMs,
      foodLeftMs,
      daysSurvived,
      canEvolve: char.era === 'prehistoric' && daysSurvived >= EVOLVE_DAYS,
      evolveDaysRequired: EVOLVE_DAYS,
      status
    };
  }

  createCharacter(email, rawName) {
    const user = this.ensureUser(email);
    if (!user) return { error: 'invalid_user' };
    // Check if current character died first
    this.checkUserDeath(user, Date.now());
    if (user.character) {
      return { error: 'character_already_alive', character: this.getCharacterVitals(user.character) };
    }
    const name = String(rawName || '').trim().slice(0, 28);
    if (name.length < 2) return { error: 'invalid_name' };

    const now = Date.now();
    // 4B: Every new life starts in prehistoric era (including after dying in modern era!)
    user.character = {
      id: 'life-' + crypto.randomBytes(6).toString('hex'),
      name,
      era: 'prehistoric',
      bornAt: now,
      lastDrinkAt: now,
      lastEatAt: now,
      waterInv: 0,
      foodInv: 0,
      money: 0,
      cratesDelivered: 0,
      lastJobAt: 0,
      rescuesReceived: 0,
      rescuesGiven: 0,
      caveSealed: true,
      kills: 0
    };
    this.save();
    return { ok: true, character: this.getCharacterVitals(user.character, now) };
  }

  checkUserDeath(user, now = Date.now()) {
    const c = user?.character;
    if (!c) return null;
    const waterDeadAt = c.lastDrinkAt + WATER_DEADLINE_MS;
    const foodDeadAt = c.lastEatAt + FOOD_DEADLINE_MS;
    if (now < waterDeadAt && now < foodDeadAt) return null;

    const diedAt = Math.min(
      now >= waterDeadAt ? waterDeadAt : Infinity,
      now >= foodDeadAt ? foodDeadAt : Infinity
    );
    const causeOfDeath = waterDeadAt <= foodDeadAt ? 'thirst' : 'hunger';
    const daysSurvived = +Math.max(0, (diedAt - c.bornAt) / (24 * 60 * 60 * 1000)).toFixed(2);

    const record = {
      id: c.id,
      name: c.name,
      eraReached: c.era,
      fellFromModern: c.era === 'modern',
      bornAt: c.bornAt,
      diedAt,
      daysSurvived,
      causeOfDeath,
      rescuesReceived: c.rescuesReceived || 0,
      rescuesGiven: c.rescuesGiven || 0,
      cratesDelivered: c.cratesDelivered || 0
    };
    user.lifeHistory = user.lifeHistory || [];
    user.lifeHistory.unshift(record);
    user.character = null;
    return { email: user.email, record };
  }

  checkAllDeaths(now = Date.now()) {
    const deaths = [];
    for (const user of Object.values(this.db.users)) {
      const died = this.checkUserDeath(user, now);
      if (died) deaths.push(died);
    }
    if (deaths.length > 0) this.save();
    return deaths;
  }

  regenResources(now = Date.now()) {
    let changed = false;
    for (const node of Object.values(this.db.resources)) {
      if (node.count >= node.max) {
        node.lastRegenAt = now;
        continue;
      }
      const elapsed = now - (node.lastRegenAt || now);
      if (elapsed >= node.regenMs) {
        const steps = Math.floor(elapsed / node.regenMs);
        node.count = Math.min(node.max, node.count + steps);
        node.lastRegenAt = node.count >= node.max ? now : node.lastRegenAt + steps * node.regenMs;
        changed = true;
      }
    }
    if (changed) this.save();
  }

  harvestResource(email, nodeId, mode = 'consume') {
    const now = Date.now();
    this.regenResources(now);
    const user = this.db.users[this.normalizeEmail(email)];
    if (!user || !user.character) return { error: 'no_living_character' };
    if (this.checkUserDeath(user, now)) {
      this.save();
      return { error: 'character_died' };
    }
    const node = this.db.resources[nodeId];
    if (!node) return { error: 'unknown_resource' };
    if (node.era !== user.character.era) return { error: 'wrong_era' };
    if (node.count <= 0) return { error: 'resource_empty', nextRegenInMs: Math.max(0, node.lastRegenAt + node.regenMs - now) };

    const c = user.character;
    if (mode === 'pack') {
      const totalInv = (c.waterInv || 0) + (c.foodInv || 0);
      if (totalInv >= MAX_INV_TOTAL) return { error: 'inventory_full' };
      if (node.kind === 'water') {
        c.waterInv = (c.waterInv || 0) + 1;
      } else {
        c.foodInv = (c.foodInv || 0) + 1;
      }
    } else {
      if (node.kind === 'water') c.lastDrinkAt = now;
      else c.lastEatAt = now;
    }

    if (node.count === node.max) node.lastRegenAt = now;
    node.count -= 1;
    this.save();
    return {
      ok: true,
      node: { ...node },
      character: this.getCharacterVitals(c, now)
    };
  }

  consumeInventory(email, itemType) {
    const now = Date.now();
    const user = this.db.users[this.normalizeEmail(email)];
    if (!user || !user.character) return { error: 'no_living_character' };
    if (this.checkUserDeath(user, now)) {
      this.save();
      return { error: 'character_died' };
    }
    const c = user.character;
    if (itemType === 'water') {
      if ((c.waterInv || 0) <= 0) return { error: 'no_item' };
      c.waterInv -= 1;
      c.lastDrinkAt = now;
    } else if (itemType === 'food') {
      if ((c.foodInv || 0) <= 0) return { error: 'no_item' };
      c.foodInv -= 1;
      c.lastEatAt = now;
    } else {
      return { error: 'invalid_item' };
    }
    this.save();
    return { ok: true, character: this.getCharacterVitals(c, now) };
  }

  completeJobCrate(email) {
    const now = Date.now();
    const user = this.db.users[this.normalizeEmail(email)];
    if (!user || !user.character) return { error: 'no_living_character' };
    if (this.checkUserDeath(user, now)) {
      this.save();
      return { error: 'character_died' };
    }
    const c = user.character;
    if (c.era !== 'modern') return { error: 'wrong_era' };
    if (now - (c.lastJobAt || 0) < 3500) return { error: 'job_cooldown' };

    c.lastJobAt = now;
    c.money = (c.money || 0) + JOB_PAY_PER_CRATE;
    c.cratesDelivered = (c.cratesDelivered || 0) + 1;
    this.save();
    return {
      ok: true,
      earned: JOB_PAY_PER_CRATE,
      character: this.getCharacterVitals(c, now)
    };
  }

  buyFromShop(email, itemType, mode = 'consume') {
    const now = Date.now();
    const user = this.db.users[this.normalizeEmail(email)];
    if (!user || !user.character) return { error: 'no_living_character' };
    if (this.checkUserDeath(user, now)) {
      this.save();
      return { error: 'character_died' };
    }
    const c = user.character;
    if (c.era !== 'modern') return { error: 'wrong_era' };
    const price = SHOP_PRICES[itemType];
    if (!price) return { error: 'invalid_item' };
    if ((c.money || 0) < price) return { error: 'not_enough_money' };

    if (mode === 'pack') {
      const totalInv = (c.waterInv || 0) + (c.foodInv || 0);
      if (totalInv >= MAX_INV_TOTAL) return { error: 'inventory_full' };
      if (itemType === 'water') {
        c.waterInv = (c.waterInv || 0) + 1;
      } else {
        c.foodInv = (c.foodInv || 0) + 1;
      }
    } else {
      if (itemType === 'water') c.lastDrinkAt = now;
      else c.lastEatAt = now;
    }
    c.money -= price;
    this.save();
    return { ok: true, spent: price, character: this.getCharacterVitals(c, now) };
  }

  evolveToModern(email) {
    const now = Date.now();
    const cleanEmail = this.normalizeEmail(email);
    const user = this.db.users[cleanEmail];
    if (!user || !user.character) return { error: 'no_living_character' };
    if (this.checkUserDeath(user, now)) {
      this.save();
      return { error: 'character_died' };
    }
    const freeSwitch = this.canFreeSwitchEra(cleanEmail);
    const vitals = this.getCharacterVitals(user.character, now);

    if (freeSwitch) {
      if (user.character.era === 'modern') {
        user.character.era = 'prehistoric';
      } else {
        user.character.era = 'modern';
        if (!user.character.receivedModernBonus) {
          user.character.money = (user.character.money || 0) + 10;
          user.character.receivedModernBonus = true;
        }
      }
      this.save();
      return { ok: true, era: user.character.era, character: this.getCharacterVitals(user.character, now) };
    }

    if (user.character.era === 'modern') return { error: 'already_modern' };
    if (!vitals.canEvolve) return { error: 'not_enough_days', daysSurvived: vitals.daysSurvived, required: EVOLVE_DAYS };

    user.character.era = 'modern';
    user.character.money = (user.character.money || 0) + 10; // starter pocket money
    user.character.receivedModernBonus = true;
    this.save();
    return { ok: true, era: 'modern', character: this.getCharacterVitals(user.character, now) };
  }

  rescuePlayer(rescuerEmail, targetEmail, itemType) {
    const now = Date.now();
    const rescuer = this.db.users[this.normalizeEmail(rescuerEmail)];
    const target = this.db.users[this.normalizeEmail(targetEmail)];
    if (!rescuer || !rescuer.character) return { error: 'no_living_character' };
    if (!target || !target.character) return { error: 'target_not_alive' };
    if (rescuer.email === target.email) return { error: 'cannot_rescue_self' };
    if (rescuer.character.era !== target.character.era) return { error: 'different_era' };

    const rc = rescuer.character;
    const tc = target.character;
    if (itemType === 'water') {
      if ((rc.waterInv || 0) <= 0) return { error: 'no_item' };
      rc.waterInv -= 1;
      tc.lastDrinkAt = now;
    } else if (itemType === 'food') {
      if ((rc.foodInv || 0) <= 0) return { error: 'no_item' };
      rc.foodInv -= 1;
      tc.lastEatAt = now;
    } else {
      return { error: 'invalid_item' };
    }

    rc.rescuesGiven = (rc.rescuesGiven || 0) + 1;
    tc.rescuesReceived = (tc.rescuesReceived || 0) + 1;
    const entry = {
      at: now,
      fromEmail: rescuer.email,
      fromName: rc.name,
      toEmail: target.email,
      toName: tc.name,
      itemType,
      era: rc.era
    };
    this.db.rescues.unshift(entry);
    if (this.db.rescues.length > 200) this.db.rescues.length = 200;
    this.save();

    return {
      ok: true,
      rescue: entry,
      rescuerCharacter: this.getCharacterVitals(rc, now),
      targetCharacter: this.getCharacterVitals(tc, now)
    };
  }

  tradeToPlayer(fromEmail, toEmail, { water = 0, food = 0, money = 0 } = {}) {
    const now = Date.now();
    const sender = this.db.users[this.normalizeEmail(fromEmail)];
    const recipient = this.db.users[this.normalizeEmail(toEmail)];
    if (!sender || !sender.character) return { error: 'no_living_character' };
    if (!recipient || !recipient.character) return { error: 'target_not_alive' };
    if (sender.email === recipient.email) return { error: 'cannot_trade_self' };

    const w = Math.max(0, Math.floor(Number(water) || 0));
    const f = Math.max(0, Math.floor(Number(food) || 0));
    const m = Math.max(0, Math.floor(Number(money) || 0));
    if (w + f + m <= 0) return { error: 'empty_trade' };

    const sc = sender.character;
    const rc = recipient.character;
    if ((sc.waterInv || 0) < w || (sc.foodInv || 0) < f || (sc.money || 0) < m) {
      return { error: 'insufficient_items' };
    }
    if ((rc.waterInv || 0) + (rc.foodInv || 0) + w + f > MAX_INV_TOTAL) {
      return { error: 'target_inventory_full' };
    }

    sc.waterInv -= w;
    sc.foodInv -= f;
    sc.money -= m;
    rc.waterInv = (rc.waterInv || 0) + w;
    rc.foodInv = (rc.foodInv || 0) + f;
    rc.money = (rc.money || 0) + m;
    this.save();

    return {
      ok: true,
      senderCharacter: this.getCharacterVitals(sc, now),
      recipientCharacter: this.getCharacterVitals(rc, now),
      transfer: { water: w, food: f, money: m, fromName: sc.name, toName: rc.name }
    };
  }

  setCaveSealed(email, sealed) {
    const now = Date.now();
    const user = this.db.users[this.normalizeEmail(email)];
    if (!user || !user.character) return { error: 'no_living_character' };
    if (this.checkUserDeath(user, now)) {
      this.save();
      return { error: 'character_died' };
    }
    user.character.caveSealed = Boolean(sealed);
    this.save();
    return { ok: true, sealed: user.character.caveSealed, character: this.getCharacterVitals(user.character, now) };
  }

  killPlayer(killerEmail, targetEmail) {
    const now = Date.now();
    const killer = this.db.users[this.normalizeEmail(killerEmail)];
    const target = this.db.users[this.normalizeEmail(targetEmail)];
    if (!killer || !killer.character) return { error: 'no_living_character' };
    if (!target || !target.character) return { error: 'target_not_alive' };
    if (killer.email === target.email) return { error: 'cannot_kill_self' };
    if (this.checkUserDeath(killer, now)) {
      this.save();
      return { error: 'character_died' };
    }
    if (this.checkUserDeath(target, now)) {
      this.save();
      return { error: 'target_not_alive' };
    }
    if (killer.character.era !== target.character.era) return { error: 'different_era' };
    if (target.character.caveSealed) return { error: 'cave_sealed' };

    const tc = target.character;
    const daysSurvived = +Math.max(0, (now - tc.bornAt) / (24 * 60 * 60 * 1000)).toFixed(2);
    const record = {
      id: tc.id,
      name: tc.name,
      eraReached: tc.era,
      fellFromModern: tc.era === 'modern',
      bornAt: tc.bornAt,
      diedAt: now,
      daysSurvived,
      causeOfDeath: 'killed',
      killedBy: killer.character.name,
      rescuesReceived: tc.rescuesReceived || 0,
      rescuesGiven: tc.rescuesGiven || 0,
      cratesDelivered: tc.cratesDelivered || 0
    };
    target.lifeHistory = target.lifeHistory || [];
    target.lifeHistory.unshift(record);
    target.character = null;
    killer.character.kills = (killer.character.kills || 0) + 1;
    this.save();
    return {
      ok: true,
      killerCharacter: this.getCharacterVitals(killer.character, now),
      victimEmail: target.email,
      record
    };
  }

  getCourtyardSnapshot(era = 'prehistoric', now = Date.now()) {
    this.regenResources(now);
    const resources = Object.values(this.db.resources)
      .filter((r) => r.era === era)
      .map((r) => ({
        ...r,
        nextRegenInMs: r.count < r.max ? Math.max(0, r.lastRegenAt + r.regenMs - now) : 0
      }));

    const dwellings = [];
    for (const user of Object.values(this.db.users)) {
      if (!user.character || user.character.era !== era) continue;
      const v = this.getCharacterVitals(user.character, now);
      if (v.status === 'dead') continue;
      dwellings.push({
        slotIndex: user.slotIndex,
        ownerEmail: user.email,
        characterName: v.name,
        daysSurvived: v.daysSurvived,
        waterLeftMs: v.waterLeftMs,
        foodLeftMs: v.foodLeftMs,
        status: v.status,
        caveSealed: Boolean(v.caveSealed),
        rescuesReceived: v.rescuesReceived || 0
      });
    }

    const { slotCount, courtyardRadius } = computeRingMetrics(dwellings);
    return {
      era,
      resources,
      dwellings,
      slotCount,
      courtyardRadius,
      serverTime: now,
      evolveDaysRequired: EVOLVE_DAYS
    };
  }
}
