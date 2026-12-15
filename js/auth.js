// Accounts are stored in this browser (localStorage). Passwords are salted and hashed,
// never stored as plain text. Google accounts are identified by their Google user id.
const ACC = 'cork9.accounts', SES = 'cork9.session';

async function sha256(text) {
  if (window.crypto && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // fallback for non-secure contexts
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  return ((h1 >>> 0).toString(16) + (h2 >>> 0).toString(16)).padStart(16, '0');
}
const randId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export function decodeJwt(token) {
  const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  const json = decodeURIComponent(atob(part).split('').map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')).join(''));
  return JSON.parse(json);
}

export class Auth {
  constructor() {
    try { this.accounts = JSON.parse(localStorage.getItem(ACC)) || {}; } catch { this.accounts = {}; }
  }
  _save() { try { localStorage.setItem(ACC, JSON.stringify(this.accounts)); } catch { /* ignore */ } }
  current() {
    const id = localStorage.getItem(SES);
    return id && this.accounts[id] ? this.accounts[id] : null;
  }
  _find(fn) { return Object.values(this.accounts).find(fn); }
  _login(acc) { localStorage.setItem(SES, acc.id); acc.lastLogin = Date.now(); this._save(); return acc; }

  async signUp({ username, email, password }) {
    username = (username || '').trim(); email = (email || '').trim().toLowerCase();
    if (!/^[A-Za-z0-9_]{3,16}$/.test(username)) throw new Error('Username must be 3–16 letters, numbers or _');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address');
    if ((password || '').length < 6) throw new Error('Password must be at least 6 characters');
    if (this._find((a) => a.username.toLowerCase() === username.toLowerCase())) throw new Error('That username is taken');
    if (this._find((a) => a.email === email)) throw new Error('An account with that email already exists');
    const salt = randId();
    const acc = { id: 'u_' + randId(), username, email, provider: 'password', salt, hash: await sha256(salt + ':' + password), created: Date.now() };
    this.accounts[acc.id] = acc;
    return this._login(acc);
  }

  async signIn(login, password) {
    login = (login || '').trim().toLowerCase();
    const acc = this._find((a) => a.username.toLowerCase() === login || a.email === login);
    if (!acc) throw new Error('No account found with that username or email');
    if (acc.provider === 'google' && !acc.hash) throw new Error('This account uses Google. Tap "Continue with Google".');
    if ((await sha256(acc.salt + ':' + password)) !== acc.hash) throw new Error('Wrong password');
    return this._login(acc);
  }

  googleSignIn(payload) {
    let acc = this._find((a) => a.googleSub === payload.sub) || this._find((a) => a.email === (payload.email || '').toLowerCase());
    if (!acc) {
      let base = (payload.given_name || payload.name || 'Rider').replace(/[^A-Za-z0-9_]/g, '').slice(0, 12) || 'Rider';
      let name = base, n = 1;
      while (this._find((a) => a.username.toLowerCase() === name.toLowerCase())) name = base + ++n;
      acc = { id: 'g_' + payload.sub, username: name, email: (payload.email || '').toLowerCase(), provider: 'google', created: Date.now() };
      this.accounts[acc.id] = acc;
    }
    acc.googleSub = payload.sub;
    acc.picture = payload.picture || acc.picture;
    return this._login(acc);
  }

  rename(acc, username) {
    username = username.trim();
    if (!/^[A-Za-z0-9_]{3,16}$/.test(username)) throw new Error('Username must be 3–16 letters, numbers or _');
    if (this._find((a) => a.id !== acc.id && a.username.toLowerCase() === username.toLowerCase())) throw new Error('That username is taken');
    acc.username = username;
    this._save();
  }

  signOut() {
    localStorage.removeItem(SES);
    if (window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect();
  }
}
