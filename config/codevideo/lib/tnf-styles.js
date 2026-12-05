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

  // colors mirror the swatch of each style in src/core/codevideo/catalog.ts
  var tokens = {
    'pixel-art': { colors: ['#1a1c2c', '#5d275d', '#b13e53', '#ef7d57', '#ffcd75'], fonts: { heading: MONO, body: MONO }, radius: 0 },
    'hud': { colors: ['#050b14', '#00e5ff', '#00ff9c', '#ff5c33', '#c8f3ff'], fonts: { heading: MONO, body: MONO }, radius: 2 },
    'bauhaus': { colors: ['#e63946', '#f4c430', '#1d4e89', '#111111', '#f5efe0'], fonts: { heading: 'Futura, "Century Gothic", ' + SANS, body: SANS }, radius: 0 },
    'flat-vector': { colors: ['#ff7a59', '#ffc857', '#3ec1d3', '#6a4c93', '#f6f7f9'], fonts: { heading: SANS, body: SANS }, radius: 16 },
    'aurora-glass': { colors: ['#0a0f2c', '#7b5cff', '#2ee6d6', '#ff7ad9', '#c9ffbf'], fonts: { heading: SANS, body: SANS }, radius: 20 },
    'swiss-minimal': { colors: ['#ffffff', '#111111', '#e10600', '#9a9a9a'], fonts: { heading: '"Helvetica Neue", Helvetica, Arial, sans-serif', body: '"Helvetica Neue", Helvetica, Arial, sans-serif' }, radius: 0 },
    'neon-synthwave': { colors: ['#120458', '#ff2a6d', '#05d9e8', '#ffb86c', '#7a04eb'], fonts: { heading: SANS, body: SANS }, radius: 4 },
    'paper-cutout': { colors: ['#f4ecd8', '#e07a5f', '#81b29a', '#3d405b', '#f2cc8f'], fonts: { heading: SERIF, body: SERIF }, radius: 10 }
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
    }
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
