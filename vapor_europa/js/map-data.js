/**
 * vapor_europa/js/map-data.js
 * ============================================================================
 * MAPA CARTOGRÁFICO DE EUROPA STEAMPUNK (1600 × 980)
 * ============================================================================
 * Incluye:
 *  - Polígonos geográficos de Europa (continente, Gran Bretaña, Irlanda,
 *    Escandinavia, Sicilia, Córcega/Cerdeña) y cordilleras (Pirineos, Alpes,
 *    Cárpatos, Balcanes).
 *  - 36 ciudades europeas clásicas (estilo Viajeros al Tren: Europa).
 *  - 79 rutas ferroviarias (normales, dobles, túneles alpinos y ferrís).
 *  - 38 billetes de destino (6 Rutas Largas + 32 Rutas Normales).
 */
(function (root) {
  'use strict';

  const MAP_W = 1600;
  const MAP_H = 980;

  // Polígonos simplificados de masas de tierra europeas para el fondo cartográfico
  const LANDMASSES = [
    // Europa Continental + Iberia + Italia + Balcanes + Anatolia + Rusia occidental
    {
      name: 'continent',
      pts: [
        [75, 790], [65, 680], [95, 625], [160, 610], [245, 622], [292, 608],
        [275, 558], [215, 505], [198, 455], [272, 425], [358, 396], [442, 378],
        [515, 322], [588, 290], [652, 260], [678, 200], [728, 198], [736, 265],
        [818, 265], [912, 250], [998, 220], [1055, 165], [1142, 128], [1225, 92],
        [1340, 52], [1575, 45], [1585, 645], [1488, 642], [1402, 612], [1342, 642],
        [1365, 695], [1468, 725], [1572, 742], [1572, 925], [1355, 915], [1278, 868],
        [1238, 795], [1245, 755], [1202, 752], [1160, 772], [1135, 845], [1092, 912],
        [1035, 905], [995, 835], [945, 752], [875, 698], [805, 650], [745, 618],
        [765, 675], [825, 758], [868, 808], [842, 855], [785, 852], [728, 772],
        [668, 695], [615, 652], [555, 678], [468, 692], [385, 738], [322, 810],
        [228, 875], [148, 868], [92, 832]
      ]
    },
    // Escandinavia (Noruega + Suecia + Finlandia)
    {
      name: 'scandinavia',
      pts: [
        [622, 175], [648, 95], [718, 42], [845, 25], [965, 32], [1085, 45],
        [1142, 112], [1068, 128], [990, 92], [942, 148], [898, 205], [832, 220],
        [768, 205], [722, 165], [662, 188]
      ]
    },
    // Gran Bretaña
    {
      name: 'britain',
      pts: [
        [285, 342], [295, 272], [322, 195], [362, 138], [412, 142],
        [432, 202], [448, 282], [462, 340], [422, 365], [342, 368]
      ]
    },
    // Irlanda
    {
      name: 'ireland',
      pts: [
        [195, 298], [218, 240], [268, 232], [278, 285], [248, 328], [202, 325]
      ]
    },
    // Sicilia
    {
      name: 'sicily',
      pts: [
        [690, 882], [778, 868], [768, 922], [705, 916]
      ]
    },
    // Córcega y Cerdeña (decorativo cartográfico)
    {
      name: 'sardinia',
      pts: [
        [590, 742], [618, 742], [616, 822], [585, 818]
      ]
    },
    // Crimea / península norte del Mar Negro (realce visual)
    {
      name: 'crimea_hint',
      pts: [
        [1278, 598], [1345, 588], [1365, 628], [1310, 650], [1265, 625]
      ]
    }
  ];

  // Cordilleras (ilustradas en el mapa en los tramos de túneles)
  const MOUNTAINS = [
    // Pirineos
    { x: 318, y: 655, s: 1.0 }, { x: 355, y: 668, s: 1.1 }, { x: 392, y: 678, s: 0.9 },
    // Alpes
    { x: 565, y: 558, s: 1.1 }, { x: 610, y: 545, s: 1.3 }, { x: 658, y: 540, s: 1.3 },
    { x: 705, y: 548, s: 1.15 }, { x: 748, y: 558, s: 1.0 },
    // Cárpatos
    { x: 1025, y: 525, s: 1.05 }, { x: 1068, y: 555, s: 1.15 }, { x: 1098, y: 598, s: 1.05 },
    // Balcanes
    { x: 980, y: 675, s: 1.0 }, { x: 1045, y: 710, s: 1.1 }, { x: 1110, y: 718, s: 1.0 }
  ];

  // 36 ciudades icónicas europeas (coordenadas en 1600 × 980 con offsets limpios)
  const CITIES = [
    { id: 'edinburgh', name: 'Edimburgo', x: 378, y: 175, lx: 0, ly: -22 },
    { id: 'london', name: 'Londres', x: 405, y: 332, lx: -50, ly: -16 },
    { id: 'amsterdam', name: 'Ámsterdam', x: 545, y: 318, lx: 0, ly: -22 },
    { id: 'brussels', name: 'Bruselas', x: 505, y: 388, lx: -48, ly: -16 },
    { id: 'dieppe', name: 'Dieppe', x: 365, y: 428, lx: -46, ly: -14 },
    { id: 'brest', name: 'Brest', x: 245, y: 468, lx: -40, ly: 20 },
    { id: 'paris', name: 'París', x: 438, y: 482, lx: -44, ly: 18 },
    { id: 'pamplona', name: 'Pamplona', x: 325, y: 635, lx: -56, ly: -14 },
    { id: 'madrid', name: 'Madrid', x: 218, y: 728, lx: -42, ly: -18 },
    { id: 'lisboa', name: 'Lisboa', x: 108, y: 752, lx: 0, ly: 24 },
    { id: 'cadiz', name: 'Cádiz', x: 185, y: 842, lx: 0, ly: 24 },
    { id: 'barcelona', name: 'Barcelona', x: 365, y: 745, lx: 46, ly: 18 },
    { id: 'marseille', name: 'Marsella', x: 505, y: 655, lx: -18, ly: 24 },
    { id: 'zurich', name: 'Zúrich', x: 595, y: 548, lx: -34, ly: 22 },
    { id: 'frankfurt', name: 'Fráncfort', x: 615, y: 425, lx: -44, ly: -18 },
    { id: 'essen', name: 'Essen', x: 645, y: 332, lx: 0, ly: -22 },
    { id: 'munich', name: 'Múnich', x: 705, y: 495, lx: 46, ly: -12 },
    { id: 'venice', name: 'Venecia', x: 702, y: 608, lx: -44, ly: 18 },
    { id: 'rome', name: 'Roma', x: 718, y: 728, lx: -42, ly: 14 },
    { id: 'brindisi', name: 'Brindisi', x: 835, y: 785, lx: 44, ly: 16 },
    { id: 'palermo', name: 'Palermo', x: 745, y: 892, lx: 0, ly: 24 },
    { id: 'copenhagen', name: 'Copenhague', x: 735, y: 215, lx: -58, ly: -14 },
    { id: 'stockholm', name: 'Estocolmo', x: 865, y: 122, lx: 0, ly: -22 },
    { id: 'berlin', name: 'Berlín', x: 792, y: 338, lx: 0, ly: -22 },
    { id: 'danzig', name: 'Danzig', x: 938, y: 265, lx: 0, ly: -22 },
    { id: 'riga', name: 'Riga', x: 1068, y: 192, lx: 0, ly: -22 },
    { id: 'petrograd', name: 'Petrogrado', x: 1255, y: 128, lx: 0, ly: -22 },
    { id: 'warsaw', name: 'Varsovia', x: 1012, y: 368, lx: 44, ly: -16 },
    { id: 'vienna', name: 'Viena', x: 855, y: 505, lx: 42, ly: -16 },
    { id: 'budapest', name: 'Budapest', x: 958, y: 548, lx: 44, ly: -16 },
    { id: 'zagreb', name: 'Zagreb', x: 845, y: 618, lx: -44, ly: 18 },
    { id: 'sarajevo', name: 'Sarajevo', x: 965, y: 678, lx: -46, ly: 18 },
    { id: 'sofia', name: 'Sofía', x: 1092, y: 715, lx: 0, ly: -22 },
    { id: 'athens', name: 'Atenas', x: 1072, y: 865, lx: 0, ly: 24 },
    { id: 'bucharest', name: 'Bucarest', x: 1152, y: 615, lx: 48, ly: -14 },
    { id: 'constantinople', name: 'Constantinopla', x: 1258, y: 765, lx: 56, ly: 16 },
    { id: 'smyrna', name: 'Esmirna', x: 1295, y: 878, lx: 50, ly: 16 },
    { id: 'kiev', name: 'Kiev', x: 1205, y: 422, lx: 0, ly: -22 },
    { id: 'smolensk', name: 'Smolensk', x: 1282, y: 302, lx: -50, ly: -14 },
    { id: 'moskva', name: 'Moscú', x: 1445, y: 268, lx: 0, ly: -22 },
    { id: 'sevastopol', name: 'Sebastopol', x: 1335, y: 615, lx: 56, ly: -12 }
  ];

  // Rutas ferroviarias: id, from, to, len, color ('gray' o color de vagón),
  // tunnel (bool), ferries (0|1|2), parallelGroup (string opcional), offset (-1|0|1)
  const RAW_ROUTES = [
    // Islas Británicas y Canal
    { from: 'edinburgh', to: 'london', len: 4, color: 'black', group: 'edi-lon', offset: -1 },
    { from: 'edinburgh', to: 'london', len: 4, color: 'orange', group: 'edi-lon', offset: 1 },
    { from: 'london', to: 'amsterdam', len: 2, color: 'gray', ferries: 2 },
    { from: 'london', to: 'dieppe', len: 2, color: 'gray', ferries: 1, group: 'lon-die', offset: -1 },
    { from: 'london', to: 'dieppe', len: 2, color: 'gray', ferries: 1, group: 'lon-die', offset: 1 },

    // Francia y Benelux
    { from: 'brest', to: 'dieppe', len: 2, color: 'orange' },
    { from: 'brest', to: 'paris', len: 3, color: 'black' },
    { from: 'brest', to: 'pamplona', len: 4, color: 'pink' },
    { from: 'dieppe', to: 'brussels', len: 2, color: 'green' },
    { from: 'dieppe', to: 'paris', len: 1, color: 'pink' },
    { from: 'amsterdam', to: 'brussels', len: 1, color: 'black' },
    { from: 'amsterdam', to: 'essen', len: 3, color: 'yellow' },
    { from: 'amsterdam', to: 'frankfurt', len: 2, color: 'white' },
    { from: 'brussels', to: 'paris', len: 2, color: 'yellow', group: 'bru-par', offset: -1 },
    { from: 'brussels', to: 'paris', len: 2, color: 'red', group: 'bru-par', offset: 1 },
    { from: 'brussels', to: 'frankfurt', len: 2, color: 'blue' },
    { from: 'paris', to: 'frankfurt', len: 3, color: 'white', group: 'par-fra', offset: -1 },
    { from: 'paris', to: 'frankfurt', len: 3, color: 'orange', group: 'par-fra', offset: 1 },
    { from: 'paris', to: 'zurich', len: 3, color: 'gray', tunnel: true },
    { from: 'paris', to: 'marseille', len: 4, color: 'gray' },
    { from: 'paris', to: 'pamplona', len: 4, color: 'blue', group: 'par-pam', offset: -1 },
    { from: 'paris', to: 'pamplona', len: 4, color: 'green', group: 'par-pam', offset: 1 },

    // Península Ibérica
    { from: 'pamplona', to: 'madrid', len: 3, color: 'black', tunnel: true, group: 'pam-mad', offset: -1 },
    { from: 'pamplona', to: 'madrid', len: 3, color: 'white', tunnel: true, group: 'pam-mad', offset: 1 },
    { from: 'pamplona', to: 'barcelona', len: 2, color: 'gray', tunnel: true },
    { from: 'pamplona', to: 'marseille', len: 4, color: 'red' },
    { from: 'madrid', to: 'lisboa', len: 3, color: 'pink' },
    { from: 'madrid', to: 'cadiz', len: 3, color: 'orange' },
    { from: 'madrid', to: 'barcelona', len: 2, color: 'yellow' },
    { from: 'lisboa', to: 'cadiz', len: 2, color: 'blue' },
    { from: 'barcelona', to: 'marseille', len: 4, color: 'gray' },

    // Alpes, Alemania e Italia
    { from: 'marseille', to: 'zurich', len: 2, color: 'pink', tunnel: true },
    { from: 'marseille', to: 'rome', len: 4, color: 'gray', tunnel: true },
    { from: 'zurich', to: 'munich', len: 2, color: 'yellow', tunnel: true },
    { from: 'zurich', to: 'venice', len: 2, color: 'green', tunnel: true },
    { from: 'frankfurt', to: 'essen', len: 2, color: 'green' },
    { from: 'frankfurt', to: 'berlin', len: 3, color: 'black', group: 'fra-ber', offset: -1 },
    { from: 'frankfurt', to: 'berlin', len: 3, color: 'red', group: 'fra-ber', offset: 1 },
    { from: 'frankfurt', to: 'munich', len: 2, color: 'pink' },
    { from: 'munich', to: 'venice', len: 2, color: 'blue', tunnel: true },
    { from: 'munich', to: 'vienna', len: 3, color: 'orange' },
    { from: 'venice', to: 'rome', len: 2, color: 'black' },
    { from: 'venice', to: 'zagreb', len: 2, color: 'gray' },
    { from: 'rome', to: 'brindisi', len: 2, color: 'white' },
    { from: 'rome', to: 'palermo', len: 4, color: 'gray', ferries: 1 },
    { from: 'brindisi', to: 'palermo', len: 3, color: 'gray', ferries: 1 },
    { from: 'brindisi', to: 'athens', len: 4, color: 'gray', ferries: 1 },
    { from: 'palermo', to: 'smyrna', len: 6, color: 'gray', ferries: 2 },

    // Norte y Escandinavia
    { from: 'essen', to: 'copenhagen', len: 3, color: 'gray', ferries: 1 },
    { from: 'essen', to: 'berlin', len: 2, color: 'blue' },
    { from: 'copenhagen', to: 'stockholm', len: 3, color: 'yellow', group: 'cop-sto', offset: -1 },
    { from: 'copenhagen', to: 'stockholm', len: 3, color: 'white', group: 'cop-sto', offset: 1 },
    { from: 'stockholm', to: 'petrograd', len: 6, color: 'gray', tunnel: true },
    { from: 'stockholm', to: 'riga', len: 4, color: 'gray', ferries: 1 },
    { from: 'berlin', to: 'danzig', len: 4, color: 'gray' },
    { from: 'berlin', to: 'warsaw', len: 4, color: 'pink', group: 'ber-war', offset: -1 },
    { from: 'berlin', to: 'warsaw', len: 4, color: 'yellow', group: 'ber-war', offset: 1 },
    { from: 'berlin', to: 'vienna', len: 3, color: 'green' },
    { from: 'danzig', to: 'riga', len: 3, color: 'black' },
    { from: 'danzig', to: 'warsaw', len: 2, color: 'gray' },
    { from: 'riga', to: 'petrograd', len: 4, color: 'gray' },
    { from: 'riga', to: 'warsaw', len: 4, color: 'red' },

    // Europa Central y Balcanes
    { from: 'vienna', to: 'warsaw', len: 4, color: 'blue' },
    { from: 'vienna', to: 'budapest', len: 1, color: 'red', group: 'vie-bud', offset: -1 },
    { from: 'vienna', to: 'budapest', len: 1, color: 'white', group: 'vie-bud', offset: 1 },
    { from: 'vienna', to: 'zagreb', len: 2, color: 'gray' },
    { from: 'zagreb', to: 'budapest', len: 2, color: 'orange' },
    { from: 'zagreb', to: 'sarajevo', len: 3, color: 'red' },
    { from: 'budapest', to: 'sarajevo', len: 3, color: 'pink' },
    { from: 'budapest', to: 'bucharest', len: 4, color: 'gray', tunnel: true },
    { from: 'budapest', to: 'kiev', len: 6, color: 'gray', tunnel: true },
    { from: 'sarajevo', to: 'sofia', len: 2, color: 'gray', tunnel: true },
    { from: 'sarajevo', to: 'athens', len: 4, color: 'green' },
    { from: 'sofia', to: 'bucharest', len: 2, color: 'gray', tunnel: true },
    { from: 'sofia', to: 'constantinople', len: 3, color: 'blue' },
    { from: 'sofia', to: 'athens', len: 3, color: 'pink' },
    { from: 'athens', to: 'smyrna', len: 2, color: 'gray', ferries: 1 },
    { from: 'constantinople', to: 'smyrna', len: 2, color: 'gray', tunnel: true },
    { from: 'constantinople', to: 'bucharest', len: 3, color: 'yellow' },
    { from: 'constantinople', to: 'sevastopol', len: 4, color: 'gray', ferries: 2 },

    // Europa del Este y Mar Negro
    { from: 'bucharest', to: 'sevastopol', len: 4, color: 'white' },
    { from: 'bucharest', to: 'kiev', len: 4, color: 'gray' },
    { from: 'warsaw', to: 'kiev', len: 4, color: 'gray' },
    { from: 'warsaw', to: 'smolensk', len: 4, color: 'orange' },
    { from: 'kiev', to: 'smolensk', len: 3, color: 'red' },
    { from: 'kiev', to: 'sevastopol', len: 4, color: 'yellow' },
    { from: 'petrograd', to: 'smolensk', len: 4, color: 'green' },
    { from: 'petrograd', to: 'moskva', len: 4, color: 'white' },
    { from: 'smolensk', to: 'moskva', len: 2, color: 'orange' },
    { from: 'moskva', to: 'sevastopol', len: 6, color: 'black' }
  ];

  const ROUTES = RAW_ROUTES.map((r, i) => ({
    id: `r_${i}`,
    from: r.from,
    to: r.to,
    len: r.len,
    color: r.color || 'gray',
    tunnel: Boolean(r.tunnel),
    ferries: Number(r.ferries) || 0,
    group: r.group || null,
    offset: Number(r.offset) || 0
  }));

  // 6 Rutas Largas (20–21 PV) — 1 repartida al inicio a cada jugador
  const LONG_TICKETS = [
    { id: 'lt_1', from: 'lisboa', to: 'danzig', points: 20, isLong: true },
    { id: 'lt_2', from: 'edinburgh', to: 'athens', points: 21, isLong: true },
    { id: 'lt_3', from: 'cadiz', to: 'stockholm', points: 21, isLong: true },
    { id: 'lt_4', from: 'palermo', to: 'moskva', points: 20, isLong: true },
    { id: 'lt_5', from: 'brest', to: 'petrograd', points: 20, isLong: true },
    { id: 'lt_6', from: 'madrid', to: 'constantinople', points: 21, isLong: true }
  ];

  // 34 Billetes de Destino Normales (5–13 PV)
  const REGULAR_TICKETS = [
    { id: 't_01', from: 'london', to: 'berlin', points: 7 },
    { id: 't_02', from: 'london', to: 'vienna', points: 10 },
    { id: 't_03', from: 'edinburgh', to: 'paris', points: 7 },
    { id: 't_04', from: 'amsterdam', to: 'pamplona', points: 7 },
    { id: 't_05', from: 'amsterdam', to: 'warsaw', points: 9 },
    { id: 't_06', from: 'paris', to: 'vienna', points: 8 },
    { id: 't_07', from: 'paris', to: 'zagreb', points: 7 },
    { id: 't_08', from: 'brest', to: 'marseille', points: 7 },
    { id: 't_09', from: 'brest', to: 'venice', points: 8 },
    { id: 't_10', from: 'madrid', to: 'zurich', points: 8 },
    { id: 't_11', from: 'madrid', to: 'dieppe', points: 8 },
    { id: 't_12', from: 'barcelona', to: 'brussels', points: 8 },
    { id: 't_13', from: 'barcelona', to: 'munich', points: 8 },
    { id: 't_14', from: 'marseille', to: 'essen', points: 8 },
    { id: 't_15', from: 'zurich', to: 'brindisi', points: 6 },
    { id: 't_16', from: 'zurich', to: 'budapest', points: 6 },
    { id: 't_17', from: 'frankfurt', to: 'copenhagen', points: 5 },
    { id: 't_18', from: 'frankfurt', to: 'smolensk', points: 13 },
    { id: 't_19', from: 'essen', to: 'kiev', points: 10 },
    { id: 't_20', from: 'berlin', to: 'rome', points: 9 },
    { id: 't_21', from: 'berlin', to: 'bucharest', points: 8 },
    { id: 't_22', from: 'berlin', to: 'moskva', points: 12 },
    { id: 't_23', from: 'venice', to: 'constantinople', points: 10 },
    { id: 't_24', from: 'rome', to: 'smyrna', points: 8 },
    { id: 't_25', from: 'palermo', to: 'constantinople', points: 8 },
    { id: 't_26', from: 'zagreb', to: 'brindisi', points: 6 },
    { id: 't_27', from: 'vienna', to: 'stockholm', points: 11 },
    { id: 't_28', from: 'budapest', to: 'sofia', points: 5 },
    { id: 't_29', from: 'sarajevo', to: 'sevastopol', points: 8 },
    { id: 't_30', from: 'warsaw', to: 'smolensk', points: 6 },
    { id: 't_31', from: 'warsaw', to: 'constantinople', points: 10 },
    { id: 't_32', from: 'kiev', to: 'petrograd', points: 6 },
    { id: 't_33', from: 'kiev', to: 'smyrna', points: 10 },
    { id: 't_34', from: 'riga', to: 'bucharest', points: 10 }
  ];

  const CITY_BY_ID = {};
  CITIES.forEach((c) => { CITY_BY_ID[c.id] = c; });

  const ROUTE_BY_ID = {};
  ROUTES.forEach((r) => { ROUTE_BY_ID[r.id] = r; });

  root.VaporMap = {
    MAP_W,
    MAP_H,
    LANDMASSES,
    MOUNTAINS,
    CITIES,
    CITY_BY_ID,
    ROUTES,
    ROUTE_BY_ID,
    LONG_TICKETS,
    REGULAR_TICKETS
  };
})(typeof window !== 'undefined' ? window : globalThis);
