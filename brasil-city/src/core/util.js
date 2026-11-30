// Ferramentas pequenas usadas no jogo todo.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Número "aleatório" fixo para uma posição/identificador (sempre o mesmo resultado).
export function hash2(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function hash1(n, s = 0) { return hash2(n, 7919, s); }

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);

export function fmtMoney(v) {
  const neg = v < 0;
  v = Math.abs(Math.round(v));
  let s;
  if (v >= 1e9) s = (v / 1e9).toFixed(2).replace('.', ',') + ' bi';
  else if (v >= 1e6) s = (v / 1e6).toFixed(2).replace('.', ',') + ' mi';
  else s = v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '-R$ ' : 'R$ ') + s;
}
export function fmtInt(v) { return Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
export function fmtPct(v, d = 0) { return (v * 100).toFixed(d).replace('.', ',') + '%'; }

// Barramento de eventos simples
const handlers = {};
export const Bus = {
  on(ev, fn) { (handlers[ev] ||= []).push(fn); },
  off(ev, fn) { const l = handlers[ev]; if (l) { const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); } },
  emit(ev, data) { const l = handlers[ev]; if (l) for (const f of l.slice()) f(data); }
};

// Fila de prioridade (heap binário) para A* e Dijkstra
export class Heap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(val, key) {
    const k = this.k, v = this.v;
    let i = k.length; k.push(key); v.push(val);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (k[p] <= key) break;
      k[i] = k[p]; v[i] = v[p]; i = p;
    }
    k[i] = key; v[i] = val;
  }
  pop() {
    const k = this.k, v = this.v;
    const top = v[0];
    const lk = k.pop(), lv = v.pop();
    const n = k.length;
    if (n > 0) {
      let i = 0;
      while (true) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && k[c + 1] < k[c]) c++;
        if (k[c] >= lk) break;
        k[i] = k[c]; v[i] = v[c]; i = c;
      }
      k[i] = lk; v[i] = lv;
    }
    return top;
  }
  peekKey() { return this.k[0]; }
}

export function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
