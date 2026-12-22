// Replaces everything that identifies a real Tyk Cloud account in an API response with
// fixed placeholder values. Used only in record mode (TYK_CLOUD_RECORD=1), to turn live
// responses into the fixtures in fixtures/tyk-cloud.json. The rules are based on keys and
// patterns, so this file holds no real values.

const USER = { first: 'Priya', last: 'Shah', email: 'priya.shah@example.com' };
const ORG = 'Acme Org';
const TEAMS = ['Platform Team', 'Payments Team', 'Mobile Team'];
const ENVS = ['Production', 'Staging', 'Development', 'Testing'];
const DEPLOYMENTS: Record<string, string[]> = {
  Home: ['Production Control Plane', 'Staging Control Plane', 'Development Control Plane'],
  Gateway: ['Production Data Plane', 'Staging Data Plane', 'Development Data Plane'],
  Hybrid: ['on-prem-dc1', 'on-prem-dc2', 'on-prem-dc3'],
  GovernanceDashboard: ['Governance', 'Governance 2'],
  Other: ['Developer Portal', 'Developer Portal 2', 'Developer Portal 3'],
};
const FIXED_DATE = '2026-11-02';
const FIXED_TIME = '09:30:00';
const FAKE_HEX = 'a7f3c9e1b5d2084f6c3e9a1b7d5f2c0e8b4a6d1f3c9e7b5a2d4f6e8a0c1b3d5f7';
// Hosts that are public product URLs, not account data.
const PUBLIC_HOSTS = /^(?:[\w-]+\.)*(?:tyk\.io|github\.com|docker\.io|telemtra\.io|example\.com)$/;
const ACCOUNT_HOST = /\b(?:[a-z0-9-]+\.)+(?:cloud-ara\.tyk\.io|tyk\.technology|tyk\.io)\b/gi;
const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
const HEX = /\b[0-9a-f]{16,}\b/gi;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const IP = /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g;
const SECRET_KEY = /(?:key|secret|password|token)$/i;

export class CloudSanitizer {
  ids = new Map<string, string>();
  names = new Map<string, string>();
  slugs = new Map<string, string>();
  real = new Set<string>(); // every real value replaced so far, for the leak check
  private counters: Record<string, number> = {};

  private next(kind: string) {
    this.counters[kind] = (this.counters[kind] ?? 0) + 1;
    return this.counters[kind];
  }

  private name(real: unknown, list: string[], kind: string) {
    if (typeof real !== 'string' || !real || this.names.has(real)) return;
    const n = this.next(kind);
    this.names.set(real, list[n - 1] ?? `${list[0]} ${n}`);
    this.real.add(real);
  }

  // Collects the names of the user, Organisation, teams, environments and deployments.
  prime(data: unknown) {
    const walk = (o: any) => {
      if (Array.isArray(o)) return o.forEach(walk);
      if (!o || typeof o !== 'object') return;
      if ('firstName' in o || 'lastName' in o) {
        if (o.firstName && o.lastName) this.names.set(`${o.firstName} ${o.lastName}`, `${USER.first} ${USER.last}`);
        if (o.firstName) this.names.set(o.firstName, USER.first);
        if (o.lastName) this.names.set(o.lastName, USER.last);
        [o.firstName, o.lastName].filter(Boolean).forEach((v) => this.real.add(v));
      }
      if (o.org_name) { this.names.set(o.org_name, ORG); this.real.add(o.org_name); }
      if (o.team_name) this.name(o.team_name, TEAMS, 'team');
      if (o.Organisation && typeof o.Organisation === 'object' && o.Organisation.Name) {
        this.names.set(o.Organisation.Name, ORG);
        this.real.add(o.Organisation.Name);
      }
      if (typeof o.Name === 'string') {
        if ('Loadouts' in o) this.name(o.Name, TEAMS, 'team');
        else if ('Deployments' in o) this.name(o.Name, ENVS, 'env');
        else if ('Kind' in o) {
          const kind = DEPLOYMENTS[o.Kind] ? o.Kind : 'Other';
          this.name(o.Name, DEPLOYMENTS[kind], kind);
        }
      }
      if (typeof o.Namespace === 'string' && o.Namespace) this.slug(o.Namespace);
      Object.values(o).forEach(walk);
    };
    walk(data);
  }

  private fakeId(real: string) {
    const key = real.toLowerCase();
    let fake = this.ids.get(key);
    if (!fake) {
      const n = this.next('id');
      fake = /-/.test(real)
        ? `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
        : (FAKE_HEX.repeat(2).slice(0, real.length - 4) + String(n).padStart(4, '0'));
      this.ids.set(key, fake);
      this.real.add(key);
    }
    return fake;
  }

  private slug(real: string) {
    let fake = this.slugs.get(real);
    if (!fake) {
      fake = `acme-${this.next('slug')}`;
      this.slugs.set(real, fake);
      this.real.add(real);
    }
    return fake;
  }

  private host(real: string) {
    if (PUBLIC_HOSTS.test(real) && !/cloud-ara|tyk\.technology/.test(real)) return real;
    const labels = real.toLowerCase().split('.');
    const first = labels[0];
    // Deployment hosts look like "<word>-<word>-<role>.<region>.cloud-ara.tyk.io".
    const m = first.match(/^([a-z]+-[a-z]+)(-(?:hyb|dev|adm|gw|gd|dash|portal|mserv|mdcb))?$/);
    const name = m ? this.slug(m[1]) + (m[2] ?? '') : this.slug(first);
    const region = labels.find((l, i) => i > 0 && /^aws-|^gcp-|^az-/.test(l));
    this.real.add(real.toLowerCase());
    return [name, region, 'example.com'].filter(Boolean).join('.');
  }

  string(s: string, key = ''): string {
    if (this.names.has(s)) return this.names.get(s)!;
    if (key && SECRET_KEY.test(key) && s.length >= 8 && !/^\*+$/.test(s)) {
      this.real.add(s);
      return /^[0-9a-f]+$/i.test(s) ? this.fakeId(s) : 'redacted';
    }
    let out = s
      .replace(EMAIL, (e) => (this.real.add(e.toLowerCase()), USER.email))
      .replace(ACCOUNT_HOST, (h) => this.host(h))
      .replace(UUID, (u) => this.fakeId(u))
      .replace(HEX, (h) => this.fakeId(h))
      .replace(IP, () => '203.0.113.10')
      .replace(/(?<!\d)\d{4}-\d{2}-\d{2}(?!\d)/g, FIXED_DATE)
      .replace(/(?<!\d)\d{2}:\d{2}:\d{2}(?:\.\d+)?(?!\d)/g, FIXED_TIME);
    for (const [real, fake] of this.slugs) out = out.replace(new RegExp(`\\b${esc(real)}\\b`, 'g'), fake);
    for (const [real, fake] of this.names) {
      if (real.length >= 3) out = out.replace(new RegExp(`(^|[^\\w-])${esc(real)}(?![\\w-])`, 'g'), `$1${fake}`);
    }
    return out;
  }

  value(v: unknown, key = ''): unknown {
    if (typeof v === 'string') return this.string(v, key);
    if (Array.isArray(v)) return v.map((x) => this.value(x, key));
    if (v && typeof v === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, x] of Object.entries(v)) {
        if (/hubspot/i.test(k)) continue;
        out[this.string(k)] = this.value(x, k);
      }
      return out;
    }
    return v;
  }

  body(text: string): string {
    try {
      return JSON.stringify(this.value(JSON.parse(text)));
    } catch {
      return JSON.stringify(this.string(text));
    }
  }

  path(p: string) {
    return p.replace(UUID, (u) => this.fakeId(u)).replace(HEX, (h) => this.fakeId(h));
  }

  realPath(p: string) {
    let out = p;
    for (const [real, fake] of this.ids) out = out.split(fake).join(real);
    return out;
  }

  // Returns the number of real values found in `text`. Never returns the values.
  leaks(text: string) {
    const lower = text.toLowerCase();
    let n = 0;
    for (const r of this.real) {
      if (r.length < 3) continue;
      const found = /^[0-9a-f-]+$/i.test(r) || /[.@]/.test(r)
        ? lower.includes(r.toLowerCase())
        : new RegExp(`(^|[^\\w-])${esc(r)}(?![\\w-])`).test(text);
      if (found) n++;
    }
    return n;
  }
}

function esc(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
