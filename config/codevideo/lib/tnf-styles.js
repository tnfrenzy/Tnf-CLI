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
    'minimal-dark': { colors: ['#0b0b0f','#17171f','#2a2a36','#ececf1','#7c8cff'], fonts: { heading: SANS, body: SANS }, radius: 12 }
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
    'minimal-dark': function (s) { return "{S}{background-color:var(--tnf-c0);color:var(--tnf-c3);}{S} .tnf-card{background:var(--tnf-c1);border:1px solid var(--tnf-c2);border-radius:var(--tnf-radius);}{S} .tnf-accent{color:var(--tnf-c4);}".split('{S}').join(s); }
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
