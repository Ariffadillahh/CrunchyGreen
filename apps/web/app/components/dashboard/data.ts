// DEMO DATA — replace these exports with API responses later.
export type Channel = "Grab" | "Shopee" | "Offline";
export type Tx = { id: string; date: string; branch: string; channel: Channel; product: string; cat: string; qty: number; gross: number; revenue: number; cost: number; pay: string };
export type Move = { id: string; date: string; type: "IN" | "OUT" | "TRANSFER"; product: string; from: string; to: string; qty: number };
export type Inv = { branch: string; product: string; stock: number; min: number };
export const TODAY = "2026-12-07";
export const addDays = (s: string, n: number) => { const d = new Date(s + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
function rng(s: number) { return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const r = rng(2026);
export const BRANCHES = ["Jakarta Pusat", "Bandung", "Surabaya", "Bali"];
export const CHANNELS: Channel[] = ["Grab", "Shopee", "Offline"];
export const PAYMENTS = ["CASH", "QRIS", "TRANSFER"];
export const PRODUCTS = ([
  ["Green Salad Bowl", "Food", 38000, 0.48], ["Avocado Toast", "Food", 45000, 0.52], ["Quinoa Power Bowl", "Food", 62000, 0.5],
  ["Cold Pressed Juice", "Drink", 35000, 0.4], ["Matcha Latte", "Drink", 32000, 0.38], ["Kombucha", "Drink", 28000, 0.45],
  ["Veggie Wrap", "Food", 42000, 0.5], ["Granola Cup", "Snack", 25000, 0.55], ["Almond Crunch", "Snack", 30000, 0.6],
  ["Kale Chips", "Snack", 22000, 0.58], ["Smoothie Bowl", "Food", 55000, 0.47], ["Herbal Tea Pack", "Retail", 48000, 0.62],
] as [string, string, number, number][]).map(([name, cat, price, c]) => ({ name, cat, price, cost: Math.round(price * c) }));
const W = [14, 11, 9, 13, 12, 6, 8, 7, 4, 3, 7, 2], WT = W.reduce((a, b) => a + b, 0);
const pick = () => { let x = r() * WT; for (let i = 0; i < W.length; i++) { x -= W[i]; if (x <= 0) return PRODUCTS[i]; } return PRODUCTS[0]; };
export const TX: Tx[] = [];
for (let i = 119; i >= 0; i--) {
  const date = addDays(TODAY, -i), dow = new Date(date + "T00:00:00Z").getUTCDay(), wk = dow === 0 || dow === 6 ? 1.3 : 1;
  BRANCHES.forEach((b, bi) => {
    const n = Math.round([18, 13, 12, 10][bi] * wk * (0.8 + r() * 0.4) * (1 + (119 - i) / 600));
    for (let k = 0; k < n; k++) {
      const p = pick(), qty = 1 + Math.floor(r() * 4), gross = qty * p.price, d = r() < 0.25 ? (r() < 0.5 ? 0.05 : 0.1) : 0, pr = r(), ch = r();
      const channel: Channel = ch < 0.42 ? "Offline" : ch < 0.74 ? "Grab" : "Shopee";
      const pay = channel === "Offline" ? (pr < 0.45 ? "CASH" : pr < 0.85 ? "QRIS" : "TRANSFER") : (pr < 0.65 ? "QRIS" : "TRANSFER");
      TX.push({ id: `TRX-${date.replace(/-/g, "")}-${b[0]}${k}`, date, branch: b, channel, product: p.name, cat: p.cat, qty, gross, revenue: Math.round(gross * (1 - d)), cost: Math.round(qty * p.cost * (0.97 + r() * 0.06)), pay });
    }
  });
}
export const INVENTORY: Inv[] = BRANCHES.flatMap((branch) => PRODUCTS.map((p) => ({ branch, product: p.name, stock: r() < 0.07 ? 0 : Math.floor(r() * 90), min: 20 })));
export const MOVES: Move[] = Array.from({ length: 90 }, (_, i) => {
  const t = r(), type = t < 0.45 ? "IN" : t < 0.7 ? "OUT" : "TRANSFER", a = Math.floor(r() * 4), b = (a + 1 + Math.floor(r() * 3)) % 4;
  return { id: `MV-${1000 + i}`, date: addDays(TODAY, -Math.floor(r() * 60)), type, product: PRODUCTS[Math.floor(r() * 12)].name, from: type === "IN" ? "Supplier" : BRANCHES[a], to: type === "IN" ? BRANCHES[a] : type === "OUT" ? "Waste/Adjustment" : BRANCHES[b], qty: 5 + Math.floor(r() * 60) } as Move;
}).sort((x, y) => (x.date < y.date ? 1 : -1));
