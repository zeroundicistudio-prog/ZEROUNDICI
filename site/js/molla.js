// Molla smorzata criticamente: niente scatti, niente rimbalzi. x è dov'è, a dove va.
export class Molla {
  constructor(x = 0, k = 60, smorza = 1) { this.x = x; this.v = 0; this.a = x; this.k = k; this.z = smorza; }
  passo(dt) {
    const n = Math.ceil(dt / 0.012); const h = dt / n; const c = 2 * Math.sqrt(this.k) * this.z;
    for (let i = 0; i < n; i++) { this.v += (this.k * (this.a - this.x) - c * this.v) * h; this.x += this.v * h; }
    return this.x;
  }
  salta(x) { this.x = this.a = x; this.v = 0; }
}
