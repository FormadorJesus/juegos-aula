#!/usr/bin/env node
/**
 * plantilla_juego_normal/crear-juego.mjs
 * ============================================================================
 * GENERADOR RÁPIDO DE JUEGOS NORMALES 16-BIT
 * ============================================================================
 * Uso desde la raíz del repositorio:
 *   node plantilla_juego_normal/crear-juego.mjs <carpeta> "<Título del Juego>" [icono]
 *
 * Ejemplo:
 *   node plantilla_juego_normal/crear-juego.mjs piratas "Travesía Pirata Matemática" 🏴‍☠️
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
if (args.length < 2) {
  console.error('Uso: node plantilla_juego_normal/crear-juego.mjs <carpeta> "<Título del Juego>" [icono]');
  console.error('Ejemplo: node plantilla_juego_normal/crear-juego.mjs piratas "Travesía Pirata Matemática" 🏴‍☠️');
  process.exit(1);
}

const rawFolder = args[0].trim();
const title = args[1].trim();
const icon = (args[2] || '🎮').trim();

if (!/^[a-zA-Z0-9_-]+$/.test(rawFolder)) {
  console.error(`Error: el nombre de carpeta "${rawFolder}" solo puede contener letras, números, "-" y "_".`);
  process.exit(1);
}

const targetDir = path.join(repoRoot, rawFolder);
if (fs.existsSync(targetDir)) {
  console.error(`Error: ya existe la carpeta "${rawFolder}" en el repositorio.`);
  process.exit(1);
}

const EXCLUDE = new Set(['crear-juego.mjs', 'README.md']);

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (EXCLUDE.has(entry.name)) continue;
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

copyDir(__dirname, targetDir);

// 1. Generar info.json con tipo: "normal"
const infoJson = {
  titulo: title,
  tipo: 'normal',
  curso: '1.º ESO – 2.º Bachillerato · Multitema',
  participantes: '1–4 participantes',
  caracteristicas: ['Pixel Art 16-bit', '5 Fondos Animados', 'Personalizable'],
  descripcion: `${title}: juego educativo pixel-art 16-bit animado con fondos variados, participantes personalizables y conectado al Banco de Ejercicios.`,
  icono: icon,
  portada: 'portada.js',
  entrada: 'index.html'
};
fs.writeFileSync(path.join(targetDir, 'info.json'), `${JSON.stringify(infoJson, null, 2)}\n`, 'utf8');

// 2. Actualizar data/config.js con el gameId, título e icono del nuevo juego
const configPath = path.join(targetDir, 'data', 'config.js');
let configContent = fs.readFileSync(configPath, 'utf8');
configContent = configContent
  .replace(/gameId:\s*'plantilla_juego_normal'/, `gameId: '${rawFolder}'`)
  .replace(/titulo:\s*'AVENTURA PIXEL-ART 16-BIT'/, `titulo: '${title.toUpperCase().replace(/'/g, "\\'")}'`)
  .replace(/subtitulo:\s*'Plantilla Base · Juego Normal Multitema'/, `subtitulo: 'Juego Normal 16-Bit · Multitema'`)
  .replace(/icono:\s*'🧩'/, `icono: '${icon}'`);
fs.writeFileSync(configPath, configContent, 'utf8');

// 3. Actualizar <title> y marca en index.html
const htmlPath = path.join(targetDir, 'index.html');
let htmlContent = fs.readFileSync(htmlPath, 'utf8');
htmlContent = htmlContent
  .replace(/<title>.*?<\/title>/, `<title>${title} — Juego Normal 16-Bit Pixel Art</title>`)
  .replace(/>🧩<\/div>/, `>${icon}</div>`)
  .replace(/AVENTURA PIXEL-ART 16-BIT/g, title.toUpperCase())
  .replace(/data-juego="plantilla_juego_normal"/, `data-juego="${rawFolder}"`);
fs.writeFileSync(htmlPath, htmlContent, 'utf8');

// 4. Actualizar portada.js para registrar el identificador del nuevo juego en el índice general
const coverPath = path.join(targetDir, 'portada.js');
if (fs.existsSync(coverPath)) {
  let coverContent = fs.readFileSync(coverPath, 'utf8');
  coverContent = coverContent
    .replace(/register\('plantilla_juego_normal'/, `register('${rawFolder}'`)
    .replace(/portada_plantilla/g, `portada_${rawFolder}`);
  fs.writeFileSync(coverPath, coverContent, 'utf8');
}

console.log(`✅ Nuevo Juego Normal creado en: ${rawFolder}/`);
console.log('');
console.log('Siguientes pasos recomendados:');
console.log(`  1. Ajusta nombre, slots y paletas en ${rawFolder}/data/config.js`);
console.log(`  2. Dibuja tus sprites personalizados en ${rawFolder}/js/pixel-art.js`);
console.log(`  3. Personaliza la portada animada del índice general en ${rawFolder}/portada.js`);
console.log(`  4. Añade escenarios propios (opcional) con PixelFondos.register() en ${rawFolder}/js/fondos.js`);
console.log(`  5. Personaliza las reglas en los puntos "HOOK:" de ${rawFolder}/js/juego.js`);
console.log(`  6. Añade "${rawFolder}" a CATALOGO_LOCAL en index.html si quieres respaldo sin conexión.`);
