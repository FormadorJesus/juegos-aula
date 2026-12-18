/**
 * mazmorra_tactica/js/dice.js
 * ============================================================================
 * MOTOR DE DADOS D20 Y EXPRESIONES NdX+M (Ventaja, Desventaja, Críticos)
 * ============================================================================
 */
(function (root) {
  'use strict';

  function rollDie(sides) {
    return 1 + Math.floor(Math.random() * sides);
  }

  /**
   * Lanza 1d20 (o 2d20 si hay ventaja/desventaja).
   * Si hay ventaja y desventaja simultáneas, se cancelan (regla D&D 5e).
   */
  function rollD20(opts) {
    const adv = Boolean(opts && opts.advantage);
    const dis = Boolean(opts && opts.disadvantage);
    const mode = (adv && !dis) ? 'ventaja' : (!adv && dis ? 'desventaja' : 'normal');
    const d1 = rollDie(20);
    const d2 = mode === 'normal' ? null : rollDie(20);
    let chosen = d1;
    if (mode === 'ventaja') chosen = Math.max(d1, d2);
    if (mode === 'desventaja') chosen = Math.min(d1, d2);
    const critMin = (opts && opts.critMin) || 20;
    return {
      d1,
      d2,
      chosen,
      mode,
      isCrit: chosen >= critMin,
      isNat20: chosen === 20,
      isFumble: chosen === 1
    };
  }

  /**
   * Evalúa una expresión como '1d8', '2d6+3', '1d4+1', '2d4+2' o número fijo.
   * Si `doubleDice` es true (golpe crítico), duplica el número de dados lanzados.
   */
  function rollExpr(expr, opts) {
    const doubleDice = Boolean(opts && opts.doubleDice);
    const str = String(expr || '0').replace(/\s+/g, '').toLowerCase();
    const m = str.match(/^(\d+)d(\d+)([+-]\d+)?$/);
    if (!m) {
      const n = Number(str) || 0;
      return { total: n, rolls: [], bonus: n, expr: str };
    }
    const baseCount = parseInt(m[1], 10);
    const sides = parseInt(m[2], 10);
    const bonus = m[3] ? parseInt(m[3], 10) : 0;
    const count = doubleDice ? baseCount * 2 : baseCount;
    const rolls = [];
    let sum = 0;
    for (let i = 0; i < count; i++) {
      const r = rollDie(sides);
      rolls.push(r);
      sum += r;
    }
    return {
      total: Math.max(0, sum + bonus),
      rolls,
      bonus,
      sides,
      count,
      expr: `${count}d${sides}${bonus ? (bonus > 0 ? `+${bonus}` : bonus) : ''}`
    };
  }

  function formatMod(n) {
    const v = Number(n) || 0;
    return v >= 0 ? `+${v}` : String(v);
  }

  root.MazmorraDice = {
    rollDie,
    rollD20,
    rollExpr,
    formatMod
  };
})(typeof window !== 'undefined' ? window : globalThis);
