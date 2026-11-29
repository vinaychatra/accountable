// Shared sample data, formatting, icons and charts for the three mockups.
// Data follows the "Sample data" section of docs/spec.md, with today as Nov 29, 2026.
window.M = (() => {
  const TODAY = '2026-11-29';

  const STAGES = [
    { key: 'new', label: 'New', prob: 10, open: true, fill: '#06D6A0', text: '#047857', tint: '#DAF9F1' },
    { key: 'qualified', label: 'Qualified', prob: 25, open: true, fill: '#FFC145', text: '#8A5A00', tint: '#FFF6E3' },
    { key: 'proposal', label: 'Proposal', prob: 50, open: true, fill: '#F78C6B', text: '#A44A2B', tint: '#FEEEE9' },
    { key: 'negotiation', label: 'Negotiation', prob: 75, open: true, fill: '#118AB2', text: '#0B6E8E', tint: '#DBEDF3' },
    { key: 'won', label: 'Won', prob: 100, open: false, fill: '#073B4C', text: '#073B4C', tint: '#DAE2E4' },
    { key: 'lost', label: 'Lost', prob: 0, open: false, fill: '#7E969D', text: '#4F6D77', tint: '#ECEFF0' },
  ];
  const stage = (key) => STAGES.find((s) => s.key === key);

  // name, organization, main contact, stage, value, probability, close date
  const D = (n, org, c, s, v, d) => ({ n, org, c, s, v, p: stage(s).prob, d });
  const DEALS = [
    D('Support plan renewal', 'Brightwave Software', 'Maya Chen', 'new', 12000, '2027-02-10'),
    D('Loyalty app pilot', 'Copperleaf Retail', 'Chloe Martin', 'new', 18500, '2027-01-22'),
    D('Patient portal upgrade', 'Northpine Health', 'Priya Raman', 'qualified', 42000, '2027-01-15'),
    D('Fleet tracking rollout', 'Ridgeway Logistics', 'Marcus Reed', 'qualified', 27000, '2026-11-14'),
    D('Plant floor dashboards', 'Halden Manufacturing', 'Daniel Okafor', 'proposal', 64000, '2026-12-18'),
    D('Data migration', 'Brightwave Software', 'Lucas Moreau', 'proposal', 23500, '2026-11-20'),
    D('Point-of-sale refresh', 'Copperleaf Retail', 'Sofia Alvarez', 'proposal', 38000, '2027-01-08'),
    D('Clinic scheduling suite', 'Northpine Health', 'Elena Petrova', 'negotiation', 96000, '2026-12-12'),
    D('Maintenance contract', 'Halden Manufacturing', 'Daniel Okafor', 'negotiation', 31000, '2026-11-08'),
    D('Platform upgrade', 'Brightwave Software', 'Maya Chen', 'won', 48000, '2026-11-17'),
    D('Analytics add-on', 'Brightwave Software', 'Maya Chen', 'won', 15000, '2026-11-05'),
    D('Route planning', 'Ridgeway Logistics', 'Tom Becker', 'won', 26000, '2026-10-24'),
    D('Line sensors, phase 1', 'Halden Manufacturing', 'Daniel Okafor', 'won', 87000, '2026-10-03'),
    D('Telehealth licenses', 'Northpine Health', 'Elena Petrova', 'won', 41000, '2026-09-12'),
    D('E-commerce integration', 'Copperleaf Retail', 'Sofia Alvarez', 'won', 58000, '2026-08-21'),
    D('Safety training portal', 'Halden Manufacturing', 'Daniel Okafor', 'won', 22000, '2026-07-28'),
    D('Warehouse scanners', 'Ridgeway Logistics', 'Tom Becker', 'won', 34000, '2026-06-18'),
    D('Cold-chain sensors', 'Ridgeway Logistics', 'Tom Becker', 'lost', 73000, '2026-11-11'),
    D('Billing automation', 'Northpine Health', 'Priya Raman', 'lost', 52000, '2026-09-30'),
    D('In-store kiosks', 'Copperleaf Retail', 'James Whitfield', 'lost', 45000, '2026-08-06'),
  ];
  // Furthest open stage a lost deal reached before it was lost (from its stage history).
  const LOST_AT = { 'Cold-chain sensors': 'negotiation', 'Billing automation': 'proposal', 'In-store kiosks': 'qualified' };

  DEALS.forEach((d) => {
    d.exp = (d.v * d.p) / 100;
    d.late = stage(d.s).open && d.d < TODAY;
    d.daysLate = d.late ? daysBetween(d.d, TODAY) : 0;
  });

  function daysBetween(a, b) {
    return Math.round((Date.parse(b + 'T00:00:00') - Date.parse(a + 'T00:00:00')) / 86400000);
  }

  const columns = STAGES.map((s) => {
    const deals = DEALS.filter((d) => d.s === s.key);
    return {
      ...s,
      deals,
      count: deals.length,
      value: deals.reduce((t, d) => t + d.v, 0),
      exp: deals.reduce((t, d) => t + d.exp, 0),
    };
  });
  const openCols = columns.filter((c) => c.open);
  const board = {
    value: openCols.reduce((t, c) => t + c.value, 0),
    exp: openCols.reduce((t, c) => t + c.exp, 0),
    count: openCols.reduce((t, c) => t + c.count, 0),
  };

  // Last six months, the current one included.
  const MONTHS = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'].map((m) => {
    const won = DEALS.filter((d) => d.s === 'won' && d.d.startsWith(m));
    const lost = DEALS.filter((d) => d.s === 'lost' && d.d.startsWith(m));
    const label = new Date(m + '-15T00:00:00').toLocaleString('en-US', { month: 'short' });
    return { m, label, revenue: won.reduce((t, d) => t + d.v, 0), won: won.length, lost: lost.length, wonDeals: won };
  });
  const thisMonth = MONTHS[MONTHS.length - 1];
  const lastMonth = MONTHS[MONTHS.length - 2];

  // Funnel: a deal counts in every stage up to the furthest one it reached.
  const RANK = { new: 0, qualified: 1, proposal: 2, negotiation: 3, won: 4 };
  const furthest = (d) => (d.s === 'lost' ? RANK[LOST_AT[d.n]] : RANK[d.s]);
  const FUNNEL = ['new', 'qualified', 'proposal', 'negotiation', 'won'].map((k) => {
    const reached = DEALS.filter((d) => furthest(d) >= RANK[k]);
    return { ...stage(k), value: reached.reduce((t, d) => t + d.v, 0), count: reached.length };
  });
  FUNNEL.forEach((f, i) => { f.share = i === 0 ? null : Math.round((f.value / FUNNEL[i - 1].value) * 100); });

  const FOLLOW_UPS = {
    overdue: [
      { text: 'Send the revised quote', on: 'Data migration', kind: 'deal', when: '5 days overdue' },
      { text: 'Call Marcus about the new start date', on: 'Fleet tracking rollout', kind: 'deal', when: '3 days overdue' },
      { text: 'Chase the signed maintenance contract', on: 'Maintenance contract', kind: 'deal', when: '2 days overdue' },
    ],
    upcoming: [
      { text: "Prepare the demo for Elena's team", on: 'Clinic scheduling suite', kind: 'deal', when: 'Today', group: 'Today' },
      { text: 'Confirm pricing with Daniel', on: 'Plant floor dashboards', kind: 'deal', when: 'Tomorrow', group: 'Next 7 days' },
      { text: 'Follow up on the Q1 pilot', on: 'Grace Liu', kind: 'contact', when: 'Dec 2', group: 'Next 7 days' },
      { text: 'Check in after the case study', on: 'Hannah Lindqvist', kind: 'contact', when: 'Dec 4', group: 'Next 7 days' },
    ],
  };

  const RECENT = [
    { type: 'call', text: 'Walked Elena through the rollout plan. She wants weekly check-ins.', on: 'Clinic scheduling suite', ago: '2 hours ago' },
    { type: 'stage', from: 'qualified', to: 'proposal', text: 'Moved from Qualified to Proposal', on: 'Point-of-sale refresh', ago: '5 hours ago' },
    { type: 'email', text: 'Sent the proposal and pricing sheet to Sofia', on: 'Point-of-sale refresh', ago: 'Yesterday' },
    { type: 'note', text: 'Maya asked for weekend support in the renewal', on: 'Maya Chen', ago: 'Yesterday' },
    { type: 'call', text: 'Marcus said the fleet start date slips to January', on: 'Fleet tracking rollout', ago: 'Nov 27' },
    { type: 'email', text: 'Shared the warehouse case study with Hannah', on: 'Hannah Lindqvist', ago: 'Nov 26' },
    { type: 'stage', from: 'proposal', to: 'negotiation', text: 'Moved from Proposal to Negotiation', on: 'Clinic scheduling suite', ago: 'Nov 25' },
    { type: 'note', text: 'Scope grew to three databases, so the quote needs revising', on: 'Data migration', ago: 'Nov 24' },
    { type: 'stage', from: 'negotiation', to: 'won', text: 'Moved from Negotiation to Won', on: 'Platform upgrade', ago: 'Nov 17' },
    { type: 'call', text: 'Intro call with Grace, interested in a pilot in Q1', on: 'Grace Liu', ago: 'Nov 16' },
  ];
  const TYPE = {
    note: { label: 'Note', fill: '#FFC145', text: '#8A5A00', tint: '#FFF6E3', icon: 'note' },
    call: { label: 'Call', fill: '#06D6A0', text: '#047857', tint: '#DAF9F1', icon: 'phone' },
    email: { label: 'Email', fill: '#F78C6B', text: '#A44A2B', tint: '#FEEEE9', icon: 'mail' },
    stage: { label: 'Stage change', fill: '#118AB2', text: '#0B6E8E', tint: '#DBEDF3', icon: 'move' },
  };

  // Formatting
  const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
  const moneyShort = (n) => {
    if (n === 0) return '$0';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(n % 1e6 === 0 ? 0 : 1) + 'M';
    return '$' + Math.round(n / 1000) + 'K';
  };
  const date = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const dateShort = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const initials = (name) => name.split(' ').map((p) => p[0]).join('').slice(0, 2);
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');

  // Icons (Lucide shapes)
  const ICONS = {
    dashboard: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
    orgs: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>',
    contacts: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    deals: '<circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 18V6"/>',
    pipeline: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 7v7"/><path d="M12 7v4"/><path d="M16 7v9"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    note: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/>',
    move: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
    alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
    grip: '<circle cx="9" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="18" r="1"/>',
  };
  const icon = (name, size = 18, cls = '') =>
    `<svg class="icon ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

  const mark = (size = 28) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 28 28" aria-hidden="true"><rect width="28" height="28" rx="8" fill="#06D6A0"/><path d="M8 14.5l4 4 8-9" fill="none" stroke="#073B4C" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  // Charts --------------------------------------------------------------
  let uid = 0;
  const GRID = '#E3EAEC';
  const AXIS = '#4F6D77';

  function attachTip(el) {
    el.style.position = 'relative';
    const tip = document.createElement('div');
    tip.className = 'tip';
    el.appendChild(tip);
    return {
      show(html, x, y) {
        tip.innerHTML = html;
        tip.style.opacity = '1';
        const w = tip.offsetWidth;
        const left = Math.min(Math.max(x - w / 2, 0), el.clientWidth - w);
        tip.style.left = left + 'px';
        tip.style.top = Math.max(y - tip.offsetHeight - 12, 0) + 'px';
      },
      hide() { tip.style.opacity = '0'; },
    };
  }

  function niceStep(max, ticks) {
    const raw = max / ticks;
    const pow = Math.pow(10, Math.floor(Math.log10(raw)));
    const n = raw / pow;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * pow;
  }

  // Single-series line chart with optional faint area.
  function lineChart(el, o) {
    const id = 'g' + uid++;
    const W = el.clientWidth;
    const H = o.height || 220;
    const pad = { l: 48, r: o.endLabel ? 76 : 16, t: 20, b: 28 };
    const max = Math.max(...o.values);
    const step = niceStep(max, 3);
    const top = Math.ceil(max / step) * step;
    const iw = W - pad.l - pad.r;
    const ih = H - pad.t - pad.b;
    const xs = o.values.map((_, i) => pad.l + (iw * i) / (o.values.length - 1));
    const y = (v) => pad.t + ih - (v / top) * ih;
    let s = `<svg width="${W}" height="${H}" role="img" aria-label="${o.aria}">`;
    s += `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.color}" stop-opacity=".22"/><stop offset="1" stop-color="${o.color}" stop-opacity="0"/></linearGradient></defs>`;
    for (let v = 0; v <= top; v += step) {
      s += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}" stroke="${GRID}" stroke-width="1"/>`;
      s += `<text x="${pad.l - 10}" y="${y(v) + 4}" text-anchor="end" class="axis">${moneyShort(v)}</text>`;
    }
    o.labels.forEach((l, i) => { s += `<text x="${xs[i]}" y="${H - 6}" text-anchor="middle" class="axis">${l}</text>`; });
    const pts = o.values.map((v, i) => [xs[i], y(v)]);
    const path = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    if (o.area) s += `<path d="${path} L${xs[xs.length - 1]} ${y(0)} L${xs[0]} ${y(0)} Z" fill="url(#${id})"/>`;
    s += `<path d="${path}" fill="none" stroke="${o.color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
    s += `<line class="cross" x1="0" x2="0" y1="${pad.t}" y2="${y(0)}" stroke="${AXIS}" stroke-width="1" opacity="0"/>`;
    pts.forEach((p, i) => {
      const last = i === pts.length - 1;
      s += `<circle cx="${p[0]}" cy="${p[1]}" r="${last ? 5.5 : 4}" fill="${o.color}" stroke="#fff" stroke-width="2"/>`;
    });
    if (o.endLabel) {
      const p = pts[pts.length - 1];
      s += `<text x="${p[0] + 12}" y="${p[1] + 4}" class="endlabel">${money(o.values[o.values.length - 1])}</text>`;
    }
    o.values.forEach((_, i) => {
      const x0 = i === 0 ? pad.l : (xs[i - 1] + xs[i]) / 2;
      const x1 = i === xs.length - 1 ? W - pad.r : (xs[i] + xs[i + 1]) / 2;
      s += `<rect class="hit" data-i="${i}" x="${x0}" y="${pad.t}" width="${x1 - x0}" height="${ih}" fill="transparent"/>`;
    });
    s += '</svg>';
    el.innerHTML = s;
    const tip = attachTip(el);
    const cross = el.querySelector('.cross');
    el.querySelectorAll('.hit').forEach((r) => {
      r.addEventListener('mouseenter', () => {
        const i = +r.dataset.i;
        cross.setAttribute('x1', xs[i]); cross.setAttribute('x2', xs[i]); cross.setAttribute('opacity', '.35');
        tip.show(o.tip(i), xs[i], pts[i][1]);
      });
    });
    el.addEventListener('mouseleave', () => { tip.hide(); cross.setAttribute('opacity', '0'); });
  }

  // Bars for won and lost deals by month. mode: 'grouped' | 'stacked' | 'diverging'
  function outcomeBars(el, o) {
    const W = el.clientWidth;
    const H = o.height || 200;
    const mode = o.mode || 'grouped';
    const pad = { l: 32, r: 8, t: 14, b: 28 };
    const won = MONTHS.map((m) => m.won);
    const lost = MONTHS.map((m) => m.lost);
    const iw = W - pad.l - pad.r;
    const ih = H - pad.t - pad.b;
    const band = iw / MONTHS.length;
    const bw = Math.min(22, band / 3);
    const cWon = o.won || '#073B4C';
    const cLost = o.lost || '#7E969D';
    let s = `<svg width="${W}" height="${H}" role="img" aria-label="Deals won and lost by month, last 6 months">`;
    let y, base;
    // A bar with a 4px rounded data end and a square end at the baseline.
    const bar = (x, y0, h, fill, up = true) => {
      if (h <= 0) return '';
      const r = Math.min(4, h);
      if (up) return `<path d="M${x} ${y0} V${y0 - h + r} Q${x} ${y0 - h} ${x + r} ${y0 - h} H${x + bw - r} Q${x + bw} ${y0 - h} ${x + bw} ${y0 - h + r} V${y0} Z" fill="${fill}"/>`;
      return `<path d="M${x} ${y0} V${y0 + h - r} Q${x} ${y0 + h} ${x + r} ${y0 + h} H${x + bw - r} Q${x + bw} ${y0 + h} ${x + bw} ${y0 + h - r} V${y0} Z" fill="${fill}"/>`;
    };
    if (mode === 'diverging') {
      const maxUp = Math.max(...won, 1);
      const maxDown = Math.max(...lost, 1);
      const unit = ih / (maxUp + maxDown + 0.6);
      base = pad.t + unit * (maxUp + 0.3);
      for (let v = -maxDown; v <= maxUp; v++) {
        const yy = base - v * unit;
        s += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${yy}" y2="${yy}" stroke="${v === 0 ? '#9FB2B8' : GRID}" stroke-width="1"/>`;
        s += `<text x="${pad.l - 10}" y="${yy + 4}" text-anchor="end" class="axis">${Math.abs(v)}</text>`;
      }
      MONTHS.forEach((m, i) => {
        const x = pad.l + band * i + (band - bw) / 2;
        s += bar(x, base - 1, m.won * unit - 1, cWon, true);
        s += bar(x, base + 1, m.lost * unit - 1, cLost, false);
        s += `<text x="${x + bw / 2}" y="${H - 6}" text-anchor="middle" class="axis">${m.label}</text>`;
      });
    } else {
      const max = mode === 'stacked' ? Math.max(...MONTHS.map((m) => m.won + m.lost)) : Math.max(...won, ...lost);
      const top = Math.max(max, 3);
      base = pad.t + ih;
      y = (v) => (v / top) * ih;
      for (let v = 0; v <= top; v++) {
        s += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${base - y(v)}" y2="${base - y(v)}" stroke="${GRID}" stroke-width="1"/>`;
        s += `<text x="${pad.l - 10}" y="${base - y(v) + 4}" text-anchor="end" class="axis">${v}</text>`;
      }
      MONTHS.forEach((m, i) => {
        const cx = pad.l + band * i + band / 2;
        if (mode === 'grouped') {
          s += bar(cx - bw - 1, base, y(m.won), cWon);
          s += bar(cx + 1, base, y(m.lost), cLost);
        } else {
          const hw = y(m.won);
          // won sits on the baseline; lost stacks on top with a 2px surface gap
          s += m.lost ? `<rect x="${cx - bw / 2}" y="${base - hw}" width="${bw}" height="${hw}" fill="${cWon}"/>` : bar(cx - bw / 2, base, hw, cWon);
          s += bar(cx - bw / 2, base - hw - 2, y(m.lost) - 2, cLost);
        }
        s += `<text x="${cx}" y="${H - 6}" text-anchor="middle" class="axis">${m.label}</text>`;
      });
    }
    MONTHS.forEach((m, i) => {
      s += `<rect class="hit" data-i="${i}" x="${pad.l + band * i}" y="${pad.t}" width="${band}" height="${ih}" fill="transparent"/>`;
    });
    s += '</svg>';
    el.innerHTML = s;
    const tip = attachTip(el);
    el.querySelectorAll('.hit').forEach((r) => {
      r.addEventListener('mouseenter', () => {
        const i = +r.dataset.i;
        const m = MONTHS[i];
        tip.show(`<b>${m.label} 2026</b><br>${plural(m.won, 'deal')} won<br>${plural(m.lost, 'deal')} lost`, pad.l + band * i + band / 2, pad.t + 20);
      });
    });
    el.addEventListener('mouseleave', () => tip.hide());
  }

  const revenueTip = (i) => {
    const m = MONTHS[i];
    return `<b>${m.label} 2026</b><br><span class="num">${money(m.revenue)}</span> won from ${plural(m.won, 'deal')}`;
  };

  return {
    TODAY, STAGES, stage, DEALS, columns, board, MONTHS, thisMonth, lastMonth, FUNNEL, FOLLOW_UPS, RECENT, TYPE,
    money, moneyShort, date, dateShort, initials, plural, icon, mark, lineChart, outcomeBars, revenueTip,
  };
})();
