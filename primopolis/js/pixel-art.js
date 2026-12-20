/**
 * primopolis/js/pixel-art.js
 * ============================================================================
 * MOTOR GRÁFICO HD ESTILO STEAMPUNK VICTORIANO PARA PRIMOPOLIS
 * - Ciudadela de Engranajes con cúpula de cobre verdigris y torre del reloj
 * - Yacimientos de Cristales de Éter engastados en engranajes de latón
 * - Minas de vapor con castillete y calderas de cobre (J1 Azul Prusia / J2 Carmesí)
 * - Fábricas divisoras Steampunk: ÷2 (doble pistón), ÷3 (tri-condensador),
 *   ÷5 (volante de inercia) y ÷7 (torre Tesla de cobre)
 * - Transportes ferroviarios a vapor: vagoneta, locomotora de latón y acorazado real
 * - Empalme giratorio de latón, barril explosivo y moneda soberana ×2
 * - Mapa cartográfico victoriano 1600×900 con astrolabio, rosa de los vientos y marco remachado
 * ============================================================================
 */
(function (root) {
  'use strict';

  const PRIME_CRYSTALS = {
    2:  { hi: '#fff5b8', mid: '#e8aa2c', sh: '#9c5d10' },
    3:  { hi: '#ffdcb8', mid: '#e8782c', sh: '#9e3e10' },
    5:  { hi: '#b8f5dc', mid: '#26b888', sh: '#0f6e52' },
    7:  { hi: '#c4e8ff', mid: '#2e96e0', sh: '#13528a' },
    11: { hi: '#ebd4ff', mid: '#9b64e8', sh: '#59289e' },
    13: { hi: '#ffd4de', mid: '#e64e6c', sh: '#941935' }
  };

  function pickDepositCrystal(value) {
    if (value <= 15) return PRIME_CRYSTALS[2];
    if (value <= 35) return PRIME_CRYSTALS[3];
    if (value <= 77) return PRIME_CRYSTALS[5];
    if (value <= 133) return PRIME_CRYSTALS[7];
    if (value <= 210) return PRIME_CRYSTALS[11];
    return PRIME_CRYSTALS[13];
  }

  function pickDepositKey(value) {
    if (value <= 15) return '2';
    if (value <= 35) return '3';
    if (value <= 77) return '5';
    if (value <= 133) return '7';
    if (value <= 210) return '11';
    return '13';
  }

  const assetCache = new Map();
  const readyCallbacks = [];

  function notifyReady() {
    readyCallbacks.forEach((cb) => {
      try { cb(); } catch (_) {}
    });
  }

  function loadImg(key, src) {
    if (assetCache.has(key)) return assetCache.get(key);
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => notifyReady();
    im.src = src;
    assetCache.set(key, im);
    return im;
  }

  function isReady(im) {
    return !!(im && im.complete && im.naturalWidth > 0);
  }

  // Fallback limpio transparente mientras cargan los PNG HD
  const emptyCanvas = (function () {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    return c;
  })();

  const fallbackTerrain = (function () {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 90;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#c4ae82';
    ctx.fillRect(0, 0, 160, 90);
    return c;
  })();

  function preloadAll() {
    loadImg('terrain', 'assets/terrain/map_steampunk.jpg');
    loadImg('city', 'assets/buildings/city.png');
    [1, 2].forEach((o) => {
      loadImg(`mine_${o}`, `assets/buildings/mine_${o}.png`);
      ['div2', 'div3', 'div5', 'div7'].forEach((t) => {
        loadImg(`${t}_${o}`, `assets/buildings/${t}_${o}.png`);
      });
      ['cart', 'loco', 'dread'].forEach((tr) => {
        loadImg(`tr_${tr}_${o}`, `assets/transports/${tr}_${o}.png`);
      });
    });
    ['2', '3', '5', '7', '11', '13'].forEach((k) => {
      loadImg(`ore_${k}`, `assets/deposits/ore_${k}.png`);
    });
    loadImg('junction', 'assets/props/junction.png');
    loadImg('tool_demolish', 'assets/props/tool_demolish.png');
    loadImg('tool_buy', 'assets/props/tool_buy.png');
  }

  preloadAll();

  function getOrFallback(key, fb) {
    const im = assetCache.get(key);
    return isReady(im) ? im : (fb || emptyCanvas);
  }

  const PrimoSprites = {
    onReady(cb) {
      if (typeof cb === 'function') readyCallbacks.push(cb);
    },
    getCity() {
      return getOrFallback('city');
    },
    getDeposit(value) {
      const k = pickDepositKey(value);
      return getOrFallback(`ore_${k}`);
    },
    getBuilding(type, owner) {
      if (type === 'city') return this.getCity();
      const team = owner === 2 ? 2 : 1;
      const key = `${type}_${team}`;
      return getOrFallback(key);
    },
    getTransport(owner, value, _frame, isPrimeVal) {
      const team = owner === 2 ? 2 : 1;
      const tierKey = isPrimeVal ? (value >= 17 ? 'dread' : 'loco') : 'cart';
      return getOrFallback(`tr_${tierKey}_${team}`);
    },
    getJunction() {
      return getOrFallback('junction');
    },
    getToolIcon(tool, owner) {
      const team = owner === 2 ? 2 : 1;
      if (tool === 'mine' || tool === 'div2' || tool === 'div3' || tool === 'div5' || tool === 'div7') {
        return this.getBuilding(tool, team);
      }
      if (tool === 'demolish') return getOrFallback('tool_demolish');
      if (tool === 'buy') return getOrFallback('tool_buy');
      return getOrFallback('junction');
    },
    getTerrain() {
      return getOrFallback('terrain', fallbackTerrain);
    },
    getPrimeCrystalColor(value) {
      return pickDepositCrystal(value);
    }
  };

  root.PrimoSprites = PrimoSprites;
})(typeof window !== 'undefined' ? window : globalThis);
