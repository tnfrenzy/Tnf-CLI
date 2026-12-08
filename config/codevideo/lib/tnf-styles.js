/*!
 * tnf-styles.js - fixed visual style tokens and static CSS for TNF Code Video Studio.
 * Classic script (no modules, no dependencies). Sets window.TNF_STYLES.
 *
 * API:
 *   TNF_STYLES.tokens[id]      { colors:[...], fonts:{heading, body}, radius }
 *   TNF_STYLES.css(id)         static CSS string, or "" for an unknown id
 *   TNF_STYLES.apply(root, id) sets class tnf-style-<id> on root and injects one style tag;
 *                              returns true, or false (doing nothing) for an unknown id
 * Everything is pure and static: no clocks, no randomness, no network.
 */
(function (global) {
  'use strict';

  var STYLE_TAG_ID = 'tnf-styles-style';
  var CLASS_PREFIX = 'tnf-style-';

  var SANS = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
  var MONO = 'ui-monospace, "Cascadia Mono", Consolas, "Courier New", monospace';
  var SERIF = 'Georgia, "Times New Roman", serif';
  var DISPLAY = 'Impact, "Arial Black", "Segoe UI", sans-serif';
  var HAND = '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive';
  var ROUND = 'Nunito, "Trebuchet MS", "Segoe UI", sans-serif';
  var WIN = '"MS Sans Serif", Tahoma, "Segoe UI", sans-serif';

  // colors mirror the swatch of each style in src/core/codevideo/catalog.ts
  var tokens = {
    'pixel-art': { colors: ['#1a1c2c', '#5d275d', '#b13e53', '#ef7d57', '#ffcd75'], fonts: { heading: MONO, body: MONO }, radius: 0 },
    'hud': { colors: ['#050b14', '#00e5ff', '#00ff9c', '#ff5c33', '#c8f3ff'], fonts: { heading: MONO, body: MONO }, radius: 2 },
    'bauhaus': { colors: ['#e63946', '#f4c430', '#1d4e89', '#111111', '#f5efe0'], fonts: { heading: 'Futura, "Century Gothic", ' + SANS, body: SANS }, radius: 0 },
    'flat-vector': { colors: ['#ff7a59', '#ffc857', '#3ec1d3', '#6a4c93', '#f6f7f9'], fonts: { heading: SANS, body: SANS }, radius: 16 },
    'aurora-glass': { colors: ['#0a0f2c', '#7b5cff', '#2ee6d6', '#ff7ad9', '#c9ffbf'], fonts: { heading: SANS, body: SANS }, radius: 20 },
    'swiss-minimal': { colors: ['#ffffff', '#111111', '#e10600', '#9a9a9a'], fonts: { heading: '"Helvetica Neue", Helvetica, Arial, sans-serif', body: '"Helvetica Neue", Helvetica, Arial, sans-serif' }, radius: 0 },
    'neon-synthwave': { colors: ['#120458', '#ff2a6d', '#05d9e8', '#ffb86c', '#7a04eb'], fonts: { heading: SANS, body: SANS }, radius: 4 },
    'paper-cutout': { colors: ['#f4ecd8', '#e07a5f', '#81b29a', '#3d405b', '#f2cc8f'], fonts: { heading: SERIF, body: SERIF }, radius: 10 },
    'glitch-vhs': { colors: ['#0d0d12','#ff2a55','#18f0ff','#e8e6df'], fonts: { heading: MONO, body: MONO }, radius: 0 },
    'duotone': { colors: ['#1b1464','#ff4d8d','#f5f5f5','#ffd1e3'], fonts: { heading: SANS, body: SANS }, radius: 8 },
    'halftone-pop': { colors: ['#fff4d6','#ff3b6b','#2a9df4','#ffd400','#111111'], fonts: { heading: DISPLAY, body: SANS }, radius: 0 },
    'isometric': { colors: ['#14233b','#4ea1ff','#2f6fb5','#ffb84d','#e7f0ff'], fonts: { heading: SANS, body: SANS }, radius: 6 },
    'blueprint': { colors: ['#0b3a8a','#ffffff','#9bc1ff','#ffe08a','#e6f0ff'], fonts: { heading: MONO, body: MONO }, radius: 0 },
    'neumorphism': { colors: ['#e0e5ec','#a3b1c6','#ffffff','#4a5568','#6c5ce7'], fonts: { heading: SANS, body: SANS }, radius: 24 },
    'brutalist': { colors: ['#e9e9e9','#111111','#d4ff00','#ff4fa3','#2f3bff'], fonts: { heading: MONO, body: MONO }, radius: 0 },
    'retro-70s': { colors: ['#f6e7c8','#d9531e','#e8a317','#5b3a1e','#2a7f7a'], fonts: { heading: SERIF, body: SERIF }, radius: 18 },
    'y2k-chrome': { colors: ['#dfe6f3','#8fa6d8','#ff7bd0','#2b2f77','#ffffff'], fonts: { heading: DISPLAY, body: SANS }, radius: 22 },
    'memphis': { colors: ['#fff6e5','#ff5d8f','#2ec4b6','#ffbe0b','#3a0ca3'], fonts: { heading: SANS, body: SANS }, radius: 12 },
    'vaporwave': { colors: ['#2b1055','#ff71ce','#01cdfe','#b967ff','#fffb96'], fonts: { heading: SANS, body: SANS }, radius: 4 },
    'cyberpunk': { colors: ['#0a0e1a','#fcee0a','#ff2a6d','#05d9e8','#d1f7ff'], fonts: { heading: MONO, body: MONO }, radius: 2 },
    'noir-mono': { colors: ['#0a0a0a','#3a3a3a','#8a8a8a','#f2f2f2'], fonts: { heading: SERIF, body: SERIF }, radius: 0 },
    'watercolor': { colors: ['#fbf6ec','#7fb3d5','#f1948a','#82e0aa','#5d4e60'], fonts: { heading: SERIF, body: SERIF }, radius: 14 },
    'risograph': { colors: ['#f7f1e3','#ff48b0','#0078bf','#ffe800','#222222'], fonts: { heading: SANS, body: SANS }, radius: 4 },
    'low-poly': { colors: ['#1f3a5f','#3d6fa5','#6da5d8','#f4a259','#f2f7fb'], fonts: { heading: SANS, body: SANS }, radius: 0 },
    'claymorphism': { colors: ['#fdf2f8','#ff9ecb','#8ec5ff','#ffd37a','#5b4b8a'], fonts: { heading: SANS, body: SANS }, radius: 28 },
    'art-deco': { colors: ['#0c0c0c','#d4af37','#0f5257','#f6ecd2'], fonts: { heading: SERIF, body: SERIF }, radius: 0 },
    'comic-book': { colors: ['#fff3b0','#e63946','#1d70b8','#ffffff','#111111'], fonts: { heading: DISPLAY, body: SANS }, radius: 14 },
    'terminal-code': { colors: ['#0c0c0c','#33ff66','#ffb454','#7a8794','#e6edf3'], fonts: { heading: MONO, body: MONO }, radius: 4 },
    'newspaper-print': { colors: ['#f3ecd9','#1a1a1a','#a4161a','#6b6b6b'], fonts: { heading: SERIF, body: SERIF }, radius: 0 },
    'minimal-dark': { colors: ['#0b0b0f','#17171f','#2a2a36','#ececf1','#7c8cff'], fonts: { heading: SANS, body: SANS }, radius: 12 },
    'ukiyo-e': { colors: ['#f1e6c8', '#1c3a5e', '#c2452d', '#2f6f73', '#2b2118'], fonts: { heading: SERIF, body: SERIF }, radius: 0 },
    'anime-cel': { colors: ['#ffd6e8', '#3a2f6b', '#ff5d8f', '#5ad1e6', '#fff3a8'], fonts: { heading: SANS, body: SANS }, radius: 10 },
    'chalkboard': { colors: ['#1f3a2e', '#f2f2e8', '#f7d774', '#8fd3c8', '#e88ca5'], fonts: { heading: HAND, body: HAND }, radius: 6 },
    'neon-sign': { colors: ['#0a0710', '#ff3bd4', '#38f9ff', '#ffe45e', '#6a2cff'], fonts: { heading: SANS, body: SANS }, radius: 6 },
    'pencil-sketch': { colors: ['#f5f1e6', '#3b3b3b', '#7a7a7a', '#b8b2a3', '#c25b4a'], fonts: { heading: HAND, body: SERIF }, radius: 2 },
    'sumi-e': { colors: ['#f4efe4', '#111111', '#555555', '#a8a396', '#b4281e'], fonts: { heading: SERIF, body: SERIF }, radius: 0 },
    'stained-window': { colors: ['#16213e', '#e94560', '#f7b731', '#2d98da', '#26de81'], fonts: { heading: SERIF, body: SERIF }, radius: 0 },
    'mosaic-tile': { colors: ['#e8dcc0', '#1d5c63', '#c8553d', '#e3b23c', '#6b7a3d'], fonts: { heading: SANS, body: SANS }, radius: 2 },
    'cross-stitch': { colors: ['#fbf3e4', '#c8372d', '#2a5d8f', '#e9b949', '#3f7d4e'], fonts: { heading: MONO, body: MONO }, radius: 0 },
    'knitted-wool': { colors: ['#f2e3d0', '#b23a48', '#3d5a80', '#e0a458', '#7a9e7e'], fonts: { heading: ROUND, body: ROUND }, radius: 18 },
    'origami': { colors: ['#fff7ea', '#ef476f', '#118ab2', '#ffd166', '#06d6a0'], fonts: { heading: SANS, body: SANS }, radius: 2 },
    'brick-toy': { colors: ['#ffd500', '#d01012', '#0057a8', '#00a651', '#f2f2f2'], fonts: { heading: DISPLAY, body: SANS }, radius: 4 },
    'voxel': { colors: ['#cfe8ff', '#4c9f38', '#8b5a2b', '#e0e0e0', '#f2c14e'], fonts: { heading: DISPLAY, body: SANS }, radius: 0 },
    'wireframe-3d': { colors: ['#03111c', '#00d8ff', '#0a4f6e', '#ffffff', '#ff7a00'], fonts: { heading: MONO, body: MONO }, radius: 0 },
    'topographic': { colors: ['#f1ead7', '#6b4f2a', '#c9573a', '#3d7a8a', '#8aa36b'], fonts: { heading: SERIF, body: SERIF }, radius: 2 },
    'star-map': { colors: ['#0b1233', '#f7f3d6', '#ffd166', '#7aa5ff', '#c77dff'], fonts: { heading: SANS, body: SANS }, radius: 0 },
    'holo-foil': { colors: ['#120d2b', '#ff6ec7', '#6df7ff', '#c4ff6b', '#ffffff'], fonts: { heading: SANS, body: SANS }, radius: 20 },
    'gradient-mesh': { colors: ['#ffb3c6', '#ffd6a5', '#bde0fe', '#cdb4db', '#2b2d42'], fonts: { heading: SANS, body: SANS }, radius: 28 },
    'grain-gradient': { colors: ['#f2d7c4', '#e7765a', '#7f3b6b', '#1f2a5c', '#f6e7a6'], fonts: { heading: SANS, body: SANS }, radius: 12 },
    'win95-ui': { colors: ['#008080', '#c0c0c0', '#000080', '#ffffff', '#808080'], fonts: { heading: WIN, body: WIN }, radius: 0 },
    'ascii-art': { colors: ['#0c0c0c', '#d7ffd7', '#7fbf7f', '#3a5f3a', '#ffcc66'], fonts: { heading: MONO, body: MONO }, radius: 0 },
    'led-dot-matrix': { colors: ['#050505', '#ff3b1f', '#ffb000', '#3a0d08', '#39ff6a'], fonts: { heading: MONO, body: MONO }, radius: 0 },
    'sticker-die-cut': { colors: ['#fff3a0', '#ff4f81', '#2d9cdb', '#3bb273', '#ffffff'], fonts: { heading: ROUND, body: ROUND }, radius: 22 },
    'torn-paper-collage': { colors: ['#e9dcc3', '#c44536', '#284b63', '#d9a441', '#3c3c3c'], fonts: { heading: SERIF, body: SERIF }, radius: 2 },
    'polaroid-tape': { colors: ['#e8e2d4', '#ffffff', '#2b2b2b', '#e0b84c', '#6aa0c7'], fonts: { heading: HAND, body: SANS }, radius: 3 },
    'sticky-note': { colors: ['#fff176', '#ff8a80', '#80d8ff', '#b9f6ca', '#37474f'], fonts: { heading: HAND, body: HAND }, radius: 2 },
    'mono-line': { colors: ['#ffffff', '#1d1d1f', '#ff5a36', '#e8e8ed', '#6e6e73'], fonts: { heading: SANS, body: SANS }, radius: 14 },
    'kawaii-pastel': { colors: ['#ffe5ec', '#ffb3c6', '#bde0fe', '#fff1a8', '#7a5c7a'], fonts: { heading: ROUND, body: ROUND }, radius: 30 },
    'steampunk-brass': { colors: ['#2b1d14', '#b5883e', '#8c5a2b', '#d9c08c', '#4f7a6e'], fonts: { heading: SERIF, body: SERIF }, radius: 6 },
    'art-nouveau': { colors: ['#f0e4c8', '#3b5d3a', '#c08a3e', '#8c3b4a', '#2f2a24'], fonts: { heading: SERIF, body: SERIF }, radius: 14 },
    'constructivism': { colors: ['#d62828', '#f5ecd9', '#1b1b1b', '#8d8d8d', '#f2b705'], fonts: { heading: DISPLAY, body: SANS }, radius: 0 },
    'psychedelic-60s': { colors: ['#2d0a4e', '#ff2e93', '#ffd400', '#00d4ff', '#7cff4b'], fonts: { heading: DISPLAY, body: SANS }, radius: 16 }
  };

  // Style specific effects. {S} is replaced by the root selector of the style.
  var effects = {
    'pixel-art': function (s) {
      return s + '{background-color:var(--tnf-c0);image-rendering:pixelated;' +
        'background-image:linear-gradient(var(--tnf-c1) 1px,transparent 1px),linear-gradient(90deg,var(--tnf-c1) 1px,transparent 1px);' +
        'background-size:8px 8px;}' +
        s + ' *{image-rendering:pixelated;border-radius:0;}';
    },
    'hud': function (s) {
      return s + '{background-color:var(--tnf-c0);text-transform:uppercase;letter-spacing:0.12em;' +
        'background-image:repeating-linear-gradient(0deg,rgba(0,229,255,0.07) 0,rgba(0,229,255,0.07) 1px,transparent 1px,transparent 4px);}' +
        s + ' .tnf-frame{border:1px solid var(--tnf-c1);box-shadow:0 0 12px rgba(0,229,255,0.35);}' +
        s + '::after{content:"";position:absolute;left:0;right:0;top:50%;height:3px;pointer-events:none;' +
        'background:linear-gradient(180deg,transparent,rgba(0,255,156,0.25),transparent);}';
    },
    'bauhaus': function (s) {
      return s + '{background-color:var(--tnf-c4);' +
        'background-image:radial-gradient(circle at 12% 18%,var(--tnf-c0) 0,var(--tnf-c0) 9%,transparent 9.2%),' +
        'linear-gradient(135deg,transparent 0,transparent 78%,var(--tnf-c1) 78%,var(--tnf-c1) 92%,transparent 92%),' +
        'linear-gradient(90deg,transparent 0,transparent 88%,var(--tnf-c2) 88%,var(--tnf-c2) 100%);}' +
        s + ' .tnf-block{background:var(--tnf-c3);}';
    },
    'flat-vector': function (s) {
      return s + '{background-color:var(--tnf-c4);}' +
        s + ' *{box-shadow:none;text-shadow:none;}' +
        s + ' .tnf-card{background:var(--tnf-c2);border-radius:var(--tnf-radius);}';
    },
    'aurora-glass': function (s) {
      return s + '{color:#ffffff;background-color:var(--tnf-c0);' +
        'background-image:radial-gradient(ellipse at 20% 25%,rgba(123,92,255,0.55),transparent 55%),' +
        'radial-gradient(ellipse at 80% 30%,rgba(46,230,214,0.45),transparent 55%),' +
        'radial-gradient(ellipse at 50% 85%,rgba(255,122,217,0.40),transparent 60%);}' +
        s + ' .tnf-glass{background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.35);' +
        'border-radius:var(--tnf-radius);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);' +
        'box-shadow:0 8px 32px rgba(0,0,0,0.25);}';
    },
    'swiss-minimal': function (s) {
      return s + '{background-color:var(--tnf-c0);color:var(--tnf-c1);' +
        'background-image:repeating-linear-gradient(90deg,rgba(17,17,17,0.05) 0,rgba(17,17,17,0.05) 1px,transparent 1px,transparent 8.3333%);}' +
        s + ' .tnf-accent{color:var(--tnf-c2);}' +
        s + ' *{text-align:left;}';
    },
    'neon-synthwave': function (s) {
      return s + '{background-color:var(--tnf-c0);color:var(--tnf-c2);text-transform:uppercase;' +
        'background-image:linear-gradient(180deg,var(--tnf-c0) 0,var(--tnf-c4) 55%,var(--tnf-c1) 56%,var(--tnf-c0) 100%),' +
        'repeating-linear-gradient(90deg,rgba(5,217,232,0.35) 0,rgba(5,217,232,0.35) 1px,transparent 1px,transparent 48px);}' +
        s + ' h1,' + s + ' h2{color:var(--tnf-c1);text-shadow:0 0 12px var(--tnf-c1),0 0 28px var(--tnf-c4);}';
    },
    'paper-cutout': function (s) {
      return s + '{background-color:var(--tnf-c0);color:var(--tnf-c3);}' +
        s + ' .tnf-paper{background:var(--tnf-c4);border-radius:var(--tnf-radius);' +
        'box-shadow:0 6px 10px rgba(61,64,91,0.28),0 1px 0 rgba(255,255,255,0.6) inset;}' +
        s + ' .tnf-paper:nth-child(even){background:var(--tnf-c2);}';
    },
    'glitch-vhs': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c3);background-image:repeating-linear-gradient(0deg,rgba(255,255,255,0.05) 0,rgba(255,255,255,0.05) 1px,transparent 1px,transparent 4px);}{S} h1,{S} h2{text-shadow:3px 0 var(--tnf-c1),-3px 0 var(--tnf-c2);}".split('{S}').join(s); },
    'duotone': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c2);}{S} .tnf-photo{filter:grayscale(1) contrast(1.15);mix-blend-mode:screen;background-color:var(--tnf-c1);}".split('{S}').join(s); },
    'halftone-pop': function (s) { return "{S}{background-color:var(--tnf-c0);background-image:radial-gradient(circle,var(--tnf-c1) 2px,transparent 2.4px);background-size:14px 14px;color:var(--tnf-c4);}{S} h1,{S} h2{-webkit-text-stroke:2px var(--tnf-c4);}".split('{S}').join(s); },
    'isometric': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c4);background-image:repeating-linear-gradient(30deg,rgba(255,255,255,0.06) 0,rgba(255,255,255,0.06) 1px,transparent 1px,transparent 30px),repeating-linear-gradient(150deg,rgba(255,255,255,0.06) 0,rgba(255,255,255,0.06) 1px,transparent 1px,transparent 30px);}".split('{S}').join(s); },
    'blueprint': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c1);background-image:linear-gradient(rgba(255,255,255,0.12) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,0.12) 1px,transparent 1px);background-size:24px 24px;}{S} .tnf-frame{border:2px solid var(--tnf-c1);}".split('{S}').join(s); },
    'neumorphism': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c3);}{S} .tnf-card{background:var(--tnf-c0);border-radius:var(--tnf-radius);box-shadow:9px 9px 18px var(--tnf-c1),-9px -9px 18px var(--tnf-c2);}".split('{S}').join(s); },
    'brutalist': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c1);}{S} .tnf-box{border:4px solid var(--tnf-c1);box-shadow:8px 8px 0 var(--tnf-c1);background:var(--tnf-c2);}".split('{S}').join(s); },
    'retro-70s': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c3);background-image:linear-gradient(180deg,transparent 72%,var(--tnf-c1) 72%,var(--tnf-c1) 78%,var(--tnf-c2) 78%,var(--tnf-c2) 84%,var(--tnf-c4) 84%,var(--tnf-c4) 90%,transparent 90%);}".split('{S}').join(s); },
    'y2k-chrome': function (s) { return "{S}{background-color:var(--tnf-c0);background-image:linear-gradient(180deg,var(--tnf-c4) 0,var(--tnf-c0) 45%,var(--tnf-c1) 55%,var(--tnf-c0) 100%);color:var(--tnf-c3);}{S} h1,{S} h2{text-shadow:0 2px 0 var(--tnf-c4),0 4px 8px rgba(43,47,119,0.4);}".split('{S}').join(s); },
    'memphis': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c4);background-image:radial-gradient(var(--tnf-c1) 3px,transparent 3.4px),linear-gradient(135deg,transparent 78%,var(--tnf-c2) 78%,var(--tnf-c2) 88%,transparent 88%);background-size:36px 36px,72px 72px;}".split('{S}').join(s); },
    'vaporwave': function (s) { return "{S}{color:var(--tnf-c4);background-color:var(--tnf-c0);background-image:linear-gradient(180deg,var(--tnf-c0) 0,var(--tnf-c3) 60%,var(--tnf-c1) 61%,var(--tnf-c0) 100%),repeating-linear-gradient(90deg,rgba(1,205,254,0.35) 0,rgba(1,205,254,0.35) 1px,transparent 1px,transparent 56px);letter-spacing:0.18em;}".split('{S}').join(s); },
    'cyberpunk': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c4);text-transform:uppercase;background-image:repeating-linear-gradient(0deg,rgba(5,217,232,0.06) 0,rgba(5,217,232,0.06) 1px,transparent 1px,transparent 3px);}{S} h1,{S} h2{color:var(--tnf-c1);text-shadow:0 0 10px var(--tnf-c2);}".split('{S}').join(s); },
    'noir-mono': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c3);filter:grayscale(1) contrast(1.2);background-image:linear-gradient(115deg,transparent 40%,rgba(255,255,255,0.12) 50%,transparent 60%);}".split('{S}').join(s); },
    'watercolor': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c4);background-image:radial-gradient(ellipse at 20% 30%,rgba(127,179,213,0.45),transparent 55%),radial-gradient(ellipse at 78% 24%,rgba(241,148,138,0.4),transparent 55%),radial-gradient(ellipse at 55% 80%,rgba(130,224,170,0.4),transparent 60%);}".split('{S}').join(s); },
    'risograph': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c4);background-image:radial-gradient(rgba(34,34,34,0.12) 0.8px,transparent 1px);background-size:5px 5px;}{S} .tnf-ink{mix-blend-mode:multiply;}".split('{S}').join(s); },
    'low-poly': function (s) { return "{S}{color:var(--tnf-c4);background-color:var(--tnf-c0);background-image:linear-gradient(135deg,var(--tnf-c0) 25%,var(--tnf-c1) 25%,var(--tnf-c1) 50%,var(--tnf-c2) 50%,var(--tnf-c2) 75%,var(--tnf-c3) 75%);background-size:100% 100%;}".split('{S}').join(s); },
    'claymorphism': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c4);}{S} .tnf-clay{background:var(--tnf-c1);border-radius:var(--tnf-radius);box-shadow:inset -8px -8px 14px rgba(0,0,0,0.16),inset 8px 8px 14px rgba(255,255,255,0.55),10px 14px 24px rgba(91,75,138,0.25);}".split('{S}').join(s); },
    'art-deco': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c3);background-image:repeating-linear-gradient(60deg,rgba(212,175,55,0.12) 0,rgba(212,175,55,0.12) 1px,transparent 1px,transparent 22px),repeating-linear-gradient(120deg,rgba(212,175,55,0.12) 0,rgba(212,175,55,0.12) 1px,transparent 1px,transparent 22px);}{S} h1,{S} h2{color:var(--tnf-c1);letter-spacing:0.16em;text-transform:uppercase;}".split('{S}').join(s); },
    'comic-book': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c4);background-image:radial-gradient(rgba(230,57,70,0.35) 2px,transparent 2.4px);background-size:16px 16px;}{S} .tnf-bubble{background:var(--tnf-c3);border:4px solid var(--tnf-c4);border-radius:var(--tnf-radius);box-shadow:6px 6px 0 var(--tnf-c4);}".split('{S}').join(s); },
    'terminal-code': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c1);text-shadow:0 0 6px rgba(51,255,102,0.45);}{S} .tnf-warn{color:var(--tnf-c2);}{S} .tnf-note{color:var(--tnf-c3);}".split('{S}').join(s); },
    'newspaper-print': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c1);background-image:repeating-linear-gradient(0deg,rgba(26,26,26,0.04) 0,rgba(26,26,26,0.04) 1px,transparent 1px,transparent 3px);}{S} h1,{S} h2{border-bottom:4px double var(--tnf-c1);padding-bottom:6px;}".split('{S}').join(s); },
    'minimal-dark': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c3);}{S} .tnf-card{background:var(--tnf-c1);border:1px solid var(--tnf-c2);border-radius:var(--tnf-radius);}{S} .tnf-accent{color:var(--tnf-c4);}".split('{S}').join(s); },
    'ukiyo-e': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c4);background-image:linear-gradient(180deg,rgba(194,69,45,0.35) 0,transparent 16%),radial-gradient(circle at 82% 16%,var(--tnf-c2) 0,var(--tnf-c2) 7%,transparent 7.3%);}{S} h1,{S} h2{border-left:8px solid var(--tnf-c2);padding-left:12px;}{S} .tnf-wave{background:radial-gradient(circle at 50% 100%,var(--tnf-c1) 0,var(--tnf-c1) 40%,transparent 41%) 0 0/24px 12px repeat-x;}".split('{S}').join(s); },
    'anime-cel': function (s) { return "{S}{background-color:var(--tnf-c3);color:var(--tnf-c1);background-image:repeating-conic-gradient(from 0deg at 80% 20%,rgba(255,243,168,0.5) 0 4deg,transparent 4deg 14deg),linear-gradient(180deg,var(--tnf-c3) 0,var(--tnf-c0) 100%);}{S} h1,{S} h2{color:#ffffff;-webkit-text-stroke:3px var(--tnf-c1);paint-order:stroke fill;text-shadow:4px 4px 0 var(--tnf-c2);}{S} .tnf-card{background:var(--tnf-c0);border:3px solid var(--tnf-c1);border-radius:var(--tnf-radius);}".split('{S}').join(s); },
    'chalkboard': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c1);text-shadow:0 0 2px rgba(255,255,255,0.35);background-image:radial-gradient(ellipse at 25% 30%,rgba(242,242,232,0.07),transparent 50%),radial-gradient(ellipse at 75% 70%,rgba(242,242,232,0.06),transparent 55%);box-shadow:inset 0 0 0 8px #8a5a2b;}{S} h1,{S} h2{border-bottom:2px dashed var(--tnf-c2);}{S} .tnf-chalk{border:2px dashed var(--tnf-c3);border-radius:var(--tnf-radius);}".split('{S}').join(s); },
    'neon-sign': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c2);background-image:repeating-linear-gradient(0deg,rgba(106,44,255,0.22) 0,rgba(106,44,255,0.22) 1px,transparent 1px,transparent 20px),repeating-linear-gradient(90deg,rgba(106,44,255,0.18) 0,rgba(106,44,255,0.18) 1px,transparent 1px,transparent 40px);text-shadow:0 0 6px var(--tnf-c2);}{S} h1,{S} h2{color:#ffffff;text-shadow:0 0 6px var(--tnf-c1),0 0 14px var(--tnf-c1),0 0 30px var(--tnf-c1);}{S} .tnf-tube{border:3px solid var(--tnf-c3);border-radius:999px;box-shadow:0 0 8px var(--tnf-c3),inset 0 0 8px var(--tnf-c3);}".split('{S}').join(s); },
    'pencil-sketch': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c1);background-image:repeating-linear-gradient(45deg,rgba(122,122,122,0.12) 0,rgba(122,122,122,0.12) 1px,transparent 1px,transparent 4px);}{S} h1,{S} h2{border-bottom:1px solid var(--tnf-c2);letter-spacing:0.02em;}{S} .tnf-mark{background:linear-gradient(transparent 60%,rgba(194,91,74,0.4) 60%);}{S} .tnf-guide{border:1px solid var(--tnf-c3);}".split('{S}').join(s); },
    'sumi-e': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c1);background-image:radial-gradient(ellipse at 70% 100%,rgba(85,85,85,0.35),transparent 60%),radial-gradient(ellipse at 20% 85%,rgba(168,163,150,0.45),transparent 55%);}{S} h1,{S} h2{letter-spacing:0.2em;font-weight:400;}{S} .tnf-seal{background:var(--tnf-c4);color:var(--tnf-c0);padding:4px 6px;display:inline-block;}".split('{S}').join(s); },
    'stained-window': function (s) { return "{S}{background-color:var(--tnf-c0);color:#ffffff;background-image:conic-gradient(from 0deg at 50% 45%,var(--tnf-c1) 0 30deg,var(--tnf-c2) 30deg 60deg,var(--tnf-c3) 60deg 90deg,var(--tnf-c4) 90deg 120deg,var(--tnf-c1) 120deg 150deg,var(--tnf-c2) 150deg 180deg,var(--tnf-c3) 180deg 210deg,var(--tnf-c4) 210deg 240deg,var(--tnf-c1) 240deg 270deg,var(--tnf-c2) 270deg 300deg,var(--tnf-c3) 300deg 330deg,var(--tnf-c4) 330deg 360deg);}{S} .tnf-pane{background:rgba(22,33,62,0.55);border:4px solid var(--tnf-c0);}{S} h1,{S} h2{text-shadow:0 2px 0 var(--tnf-c0);}".split('{S}').join(s); },
    'mosaic-tile': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c1);background-image:linear-gradient(rgba(255,255,255,0.9) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,0.9) 1px,transparent 1px);background-size:16px 16px;}{S} .tnf-tile{background:var(--tnf-c1);color:var(--tnf-c0);border-radius:2px;box-shadow:inset 0 0 0 1px rgba(255,255,255,0.4);}{S} .tnf-tile:nth-child(even){background:var(--tnf-c2);}".split('{S}').join(s); },
    'cross-stitch': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c2);background-image:radial-gradient(circle,rgba(42,93,143,0.35) 1px,transparent 1.4px);background-size:8px 8px;letter-spacing:0.08em;}{S} h1,{S} h2{color:var(--tnf-c1);text-transform:uppercase;}{S} .tnf-stitch{border:3px dashed var(--tnf-c1);outline:2px dashed var(--tnf-c3);outline-offset:4px;}".split('{S}').join(s); },
    'knitted-wool': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c2);background-image:repeating-linear-gradient(90deg,rgba(0,0,0,0.06) 0,rgba(0,0,0,0.06) 2px,transparent 2px,transparent 5px),repeating-linear-gradient(0deg,rgba(255,255,255,0.22) 0,rgba(255,255,255,0.22) 2px,transparent 2px,transparent 4px);}{S} .tnf-knit{background:var(--tnf-c1);color:var(--tnf-c0);border-radius:var(--tnf-radius);border:3px dotted rgba(255,255,255,0.65);}".split('{S}').join(s); },
    'origami': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c2);background-image:linear-gradient(135deg,transparent 0,transparent 50%,rgba(0,0,0,0.05) 50%);}{S} .tnf-fold{background-color:var(--tnf-c2);background-image:linear-gradient(135deg,transparent 50%,rgba(0,0,0,0.22) 50%);color:#ffffff;border-radius:var(--tnf-radius);box-shadow:3px 4px 6px rgba(0,0,0,0.25);}{S} .tnf-fold:nth-child(even){background-color:var(--tnf-c1);}".split('{S}').join(s); },
    'brick-toy': function (s) { return "{S}{background-color:var(--tnf-c4);color:#111111;background-image:radial-gradient(circle,rgba(0,0,0,0.12) 3px,transparent 3.4px);background-size:24px 24px;}{S} .tnf-brick{background:var(--tnf-c1);color:var(--tnf-c4);border-radius:var(--tnf-radius);box-shadow:inset 0 -5px 0 rgba(0,0,0,0.22),0 3px 0 rgba(0,0,0,0.3);}{S} .tnf-brick:nth-child(3n+2){background:var(--tnf-c2);}{S} .tnf-brick:nth-child(3n){background:var(--tnf-c0);}".split('{S}').join(s); },
    'voxel': function (s) { return "{S}{background-color:var(--tnf-c0);color:#1b2a1a;background-image:repeating-linear-gradient(30deg,rgba(0,0,0,0.07) 0,rgba(0,0,0,0.07) 1px,transparent 1px,transparent 24px),repeating-linear-gradient(150deg,rgba(0,0,0,0.07) 0,rgba(0,0,0,0.07) 1px,transparent 1px,transparent 24px);}{S} .tnf-block{background:var(--tnf-c1);border-bottom:8px solid var(--tnf-c2);box-shadow:8px 0 0 rgba(0,0,0,0.28);}{S} h1,{S} h2{text-shadow:3px 3px 0 var(--tnf-c4);}".split('{S}').join(s); },
    'wireframe-3d': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c1);background-image:linear-gradient(rgba(0,216,255,0.18) 1px,transparent 1px),linear-gradient(90deg,rgba(0,216,255,0.18) 1px,transparent 1px);background-size:32px 32px;}{S} .tnf-wire{border:1px solid var(--tnf-c1);background:transparent;}{S} .tnf-hidden{border:1px dashed var(--tnf-c2);}{S} .tnf-axis{color:var(--tnf-c4);}".split('{S}').join(s); },
    'topographic': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c1);background-image:repeating-radial-gradient(ellipse at 70% 60%,transparent 0,transparent 14px,rgba(107,79,42,0.35) 14px,rgba(107,79,42,0.35) 15px);}{S} h1,{S} h2{color:var(--tnf-c2);}{S} .tnf-river{border-bottom:3px solid var(--tnf-c3);}".split('{S}').join(s); },
    'star-map': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c1);background-image:radial-gradient(1px 1px at 20% 30%,var(--tnf-c1) 50%,transparent 51%),radial-gradient(1px 1px at 70% 20%,var(--tnf-c1) 50%,transparent 51%),radial-gradient(1.5px 1.5px at 45% 75%,var(--tnf-c2) 50%,transparent 51%),radial-gradient(1px 1px at 85% 65%,var(--tnf-c1) 50%,transparent 51%),radial-gradient(circle at 50% 50%,transparent 0,transparent 46%,rgba(122,165,255,0.4) 46%,rgba(122,165,255,0.4) 46.4%,transparent 46.6%);}{S} h1,{S} h2{color:var(--tnf-c2);letter-spacing:0.3em;text-transform:uppercase;font-weight:400;}".split('{S}').join(s); },
    'holo-foil': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c4);background-image:linear-gradient(115deg,rgba(255,110,199,0.5),rgba(109,247,255,0.5),rgba(196,255,107,0.5),rgba(255,110,199,0.5));}{S} .tnf-foil{background:linear-gradient(115deg,var(--tnf-c1),var(--tnf-c2),var(--tnf-c3),var(--tnf-c1));color:var(--tnf-c0);border:1px solid var(--tnf-c4);border-radius:var(--tnf-radius);}".split('{S}').join(s); },
    'gradient-mesh': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c4);background-image:radial-gradient(circle at 15% 20%,var(--tnf-c1) 0,transparent 45%),radial-gradient(circle at 85% 15%,var(--tnf-c2) 0,transparent 45%),radial-gradient(circle at 70% 85%,var(--tnf-c3) 0,transparent 50%),radial-gradient(circle at 20% 85%,var(--tnf-c1) 0,transparent 45%);}{S} .tnf-card{background:var(--tnf-c4);color:var(--tnf-c0);border-radius:var(--tnf-radius);}".split('{S}').join(s); },
    'grain-gradient': function (s) { return "{S}{color:var(--tnf-c4);background-color:var(--tnf-c0);background-image:radial-gradient(rgba(255,255,255,0.14) 0.6px,transparent 0.9px),linear-gradient(180deg,var(--tnf-c3) 0,var(--tnf-c2) 45%,var(--tnf-c1) 75%,var(--tnf-c0) 100%);background-size:3px 3px,100% 100%;}{S} h1,{S} h2{color:var(--tnf-c4);text-shadow:0 2px 12px rgba(31,42,92,0.45);}".split('{S}').join(s); },
    'win95-ui': function (s) { return "{S}{background-color:var(--tnf-c0);color:#000000;}{S} *{border-radius:0;}{S} .tnf-window{background:var(--tnf-c1);border:2px solid;border-color:var(--tnf-c3) var(--tnf-c4) var(--tnf-c4) var(--tnf-c3);box-shadow:1px 1px 0 #000000;padding:2px;}{S} .tnf-title{background:linear-gradient(90deg,var(--tnf-c2),#1084d0);color:var(--tnf-c3);font-weight:700;padding:2px 6px;}".split('{S}').join(s); },
    'ascii-art': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c1);text-shadow:0 0 4px rgba(215,255,215,0.4);white-space:pre-wrap;letter-spacing:0.04em;}{S} .tnf-dim{color:var(--tnf-c2);}{S} .tnf-faint{color:var(--tnf-c3);}{S} .tnf-hot{color:var(--tnf-c4);}".split('{S}').join(s); },
    'led-dot-matrix': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c1);background-image:radial-gradient(circle,var(--tnf-c3) 1.4px,transparent 1.8px);background-size:5px 5px;text-transform:uppercase;letter-spacing:0.2em;text-shadow:0 0 6px var(--tnf-c1);}{S} .tnf-amber{color:var(--tnf-c2);text-shadow:0 0 6px var(--tnf-c2);}{S} .tnf-ok{color:var(--tnf-c4);text-shadow:0 0 6px var(--tnf-c4);}".split('{S}').join(s); },
    'sticker-die-cut': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c2);background-image:linear-gradient(rgba(255,255,255,0.45) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,0.45) 1px,transparent 1px);background-size:20px 20px;}{S} h1,{S} h2{color:var(--tnf-c1);-webkit-text-stroke:6px var(--tnf-c4);paint-order:stroke fill;}{S} .tnf-sticker{background:var(--tnf-c1);color:var(--tnf-c4);border:6px solid var(--tnf-c4);border-radius:var(--tnf-radius);box-shadow:0 4px 8px rgba(0,0,0,0.28);}".split('{S}').join(s); },
    'torn-paper-collage': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c4);background-image:radial-gradient(rgba(60,60,60,0.08) 1px,transparent 1.4px);background-size:6px 6px;}{S} .tnf-paper{background:#f7f1e1;color:var(--tnf-c4);clip-path:polygon(0 4%,6% 0,14% 3%,22% 0,31% 4%,40% 1%,50% 4%,60% 0,70% 3%,80% 0,90% 4%,100% 1%,100% 97%,92% 100%,80% 96%,66% 100%,50% 97%,34% 100%,20% 96%,8% 100%,0 97%);transform:rotate(-1.5deg);}{S} .tnf-paper:nth-child(even){background:var(--tnf-c2);color:#ffffff;transform:rotate(1.2deg);}".split('{S}').join(s); },
    'polaroid-tape': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c2);background-image:repeating-linear-gradient(0deg,rgba(43,43,43,0.05) 0,rgba(43,43,43,0.05) 1px,transparent 1px,transparent 7px);}{S} .tnf-polaroid{background:var(--tnf-c1);padding:12px 12px 36px;box-shadow:0 6px 12px rgba(0,0,0,0.3);transform:rotate(-3deg);}{S} .tnf-tape{background:rgba(224,184,76,0.75);width:64px;height:20px;transform:rotate(-30deg);}".split('{S}').join(s); },
    'sticky-note': function (s) { return "{S}{background-color:var(--tnf-c4);color:var(--tnf-c0);}{S} .tnf-note{background:var(--tnf-c0);color:var(--tnf-c4);box-shadow:2px 4px 6px rgba(0,0,0,0.4);transform:rotate(-2deg);border-radius:var(--tnf-radius);}{S} .tnf-note:nth-child(3n+2){background:var(--tnf-c1);transform:rotate(2deg);}{S} .tnf-note:nth-child(3n){background:var(--tnf-c2);transform:rotate(-1deg);}".split('{S}').join(s); },
    'mono-line': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c1);}{S} *{box-shadow:none;text-shadow:none;}{S} .tnf-card{background:var(--tnf-c3);border-radius:var(--tnf-radius);}{S} .tnf-line{border:3px solid var(--tnf-c1);border-radius:var(--tnf-radius);box-shadow:4px 4px 0 var(--tnf-c2);}{S} .tnf-accent{color:var(--tnf-c2);}".split('{S}').join(s); },
    'kawaii-pastel': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c4);background-image:radial-gradient(var(--tnf-c1) 3px,transparent 3.4px);background-size:24px 24px;}{S} .tnf-kawaii{background:#ffffff;border:3px solid var(--tnf-c1);border-radius:var(--tnf-radius);box-shadow:0 6px 0 var(--tnf-c2);}{S} h1,{S} h2{color:var(--tnf-c4);}".split('{S}').join(s); },
    'steampunk-brass': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c3);background-image:radial-gradient(circle at 20% 80%,rgba(181,136,62,0.18),transparent 40%),radial-gradient(circle at 85% 20%,rgba(79,122,110,0.16),transparent 35%);}{S} h1,{S} h2{color:var(--tnf-c1);text-shadow:1px 1px 0 #000000;}{S} .tnf-plate{background-color:var(--tnf-c2);background-image:radial-gradient(circle at 8px 8px,var(--tnf-c3) 2px,transparent 2.4px),radial-gradient(circle at calc(100% - 8px) 8px,var(--tnf-c3) 2px,transparent 2.4px),radial-gradient(circle at 8px calc(100% - 8px),var(--tnf-c3) 2px,transparent 2.4px),radial-gradient(circle at calc(100% - 8px) calc(100% - 8px),var(--tnf-c3) 2px,transparent 2.4px);border:3px solid var(--tnf-c1);border-radius:var(--tnf-radius);color:var(--tnf-c0);}".split('{S}').join(s); },
    'art-nouveau': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c4);background-image:radial-gradient(ellipse at 0 100%,rgba(59,93,58,0.25),transparent 45%),radial-gradient(ellipse at 100% 100%,rgba(59,93,58,0.25),transparent 45%);}{S} h1,{S} h2{color:var(--tnf-c1);font-style:italic;}{S} .tnf-frame{border:4px double var(--tnf-c2);border-radius:200px 200px 12px 12px;}".split('{S}').join(s); },
    'constructivism': function (s) { return "{S}{background-color:var(--tnf-c1);color:var(--tnf-c2);background-image:radial-gradient(circle at 25% 45%,var(--tnf-c0) 0,var(--tnf-c0) 30%,transparent 30.3%),linear-gradient(160deg,transparent 0,transparent 62%,var(--tnf-c2) 62%,var(--tnf-c2) 72%,transparent 72%);}{S} h1,{S} h2{background:var(--tnf-c2);color:var(--tnf-c1);display:inline-block;padding:4px 12px;text-transform:uppercase;transform:rotate(-4deg);}{S} .tnf-bar{background:var(--tnf-c2);color:var(--tnf-c1);}".split('{S}').join(s); },
    'psychedelic-60s': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c2);background-image:repeating-radial-gradient(circle at 50% 50%,var(--tnf-c1) 0,var(--tnf-c1) 24px,var(--tnf-c2) 24px,var(--tnf-c2) 48px,var(--tnf-c3) 48px,var(--tnf-c3) 72px,var(--tnf-c4) 72px,var(--tnf-c4) 96px);}{S} h1,{S} h2{color:var(--tnf-c2);-webkit-text-stroke:2px var(--tnf-c0);text-shadow:3px 3px 0 var(--tnf-c0),-2px -2px 0 var(--tnf-c1);}{S} .tnf-card{background:var(--tnf-c0);color:var(--tnf-c2);border:4px solid var(--tnf-c1);border-radius:var(--tnf-radius);}".split('{S}').join(s); }
  };

  function has(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  function isStyleId(id) {
    return typeof id === 'string' && has(tokens, id);
  }

  /** Static CSS for a style id; "" for an unknown id. */
  function css(styleId) {
    if (!isStyleId(styleId)) return '';
    var t = tokens[styleId];
    var sel = '.' + CLASS_PREFIX + styleId;
    var vars = t.colors.map(function (c, i) { return '--tnf-c' + i + ':' + c + ';'; }).join('');
    var base = sel + '{' + vars +
      '--tnf-bg:' + t.colors[0] + ';' +
      '--tnf-heading-font:' + t.fonts.heading + ';' +
      '--tnf-body-font:' + t.fonts.body + ';' +
      '--tnf-radius:' + t.radius + 'px;' +
      'font-family:var(--tnf-body-font);}' +
      sel + ' h1,' + sel + ' h2,' + sel + ' h3{font-family:var(--tnf-heading-font);}';
    return base + effects[styleId](sel);
  }

  /** Set class tnf-style-<id> on root and inject/update one style tag. */
  function apply(root, styleId) {
    if (!isStyleId(styleId) || !root) return false;
    var doc = root.ownerDocument || global.document;
    if (!doc) return false;
    var list = root.classList;
    var stale = [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].indexOf(CLASS_PREFIX) === 0) stale.push(list[i]);
    }
    for (var j = 0; j < stale.length; j++) list.remove(stale[j]);
    list.add(CLASS_PREFIX + styleId);
    var tag = doc.getElementById(STYLE_TAG_ID);
    if (!tag) {
      tag = doc.createElement('style');
      tag.id = STYLE_TAG_ID;
      (doc.head || doc.documentElement).appendChild(tag);
    }
    tag.textContent = css(styleId);
    return true;
  }

  global.TNF_STYLES = { tokens: tokens, css: css, apply: apply };
})(typeof window !== 'undefined' ? window : this);
