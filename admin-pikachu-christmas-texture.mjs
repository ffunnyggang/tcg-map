const SVG = 'http://www.w3.org/2000/svg';
const PATTERN_ID = 'quiet-finish';
// Physical stroke dimensions are in mm. Gold uses a 16-unit/mm source viewBox;
// the other four use the legacy 10-unit/mm viewBox, also through the bleed.
const swatches = new Map([
  ['christmas-01-evergreen',     [0, 10, '#b0c6a3', '#081b17', .19, .21, 4600, .39, 34, 57, .14, .51, .052, .115]],
  ['christmas-02-red-velvet',    [1, 10, '#e8a5a0', '#250b18', .19, .20, 6350, .72, 86, 149, .10, .32, .05, .13]],
  ['christmas-03-frosted-silver',[2, 10, '#f3fcff', '#315579', .26, .17, 5600, .73, 14, 70, .105, .32, .054, .14]],
  ['christmas-04-candy-cane',    [3, 10, '#fff4d9', '#5b382d', .145, .105, 4300, .74, 20, 170, .105, .31, .052, .115]],
  ['christmas-05-champagne-gold',[4, 16, '#fff4cf', '#63411e', .19, .14, 4150, .29, -48, 13, .22, .74, .043, .09]],
]);

// Reproduce the seeded MT19937 sampling of the reviewed vector proof, including
// 53-bit uniform samples and rejection sampling for the two tones. Independent
// of render time, so all preview and PDF paths use the same texture placement.
function proofSampler(seed) {
  const words = new Uint32Array(624);
  words[0] = 19650218;
  const mix = x => x ^ (x >>> 30);
  for (let j = 1; j < words.length; j++) words[j] = Math.imul(mix(words[j - 1]), 1812433253) + j;
  let i = 1;
  function advance() {
    if (++i === words.length) { words[0] = words[623]; i = 1; }
  }
  for (let j = 0; j < words.length; j++, advance()) {
    words[i] = (words[i] ^ Math.imul(mix(words[i - 1]), 1664525)) + seed;
  }
  for (let j = 0; j < words.length - 1; j++, advance()) {
    words[i] = (words[i] ^ Math.imul(mix(words[i - 1]), 1566083941)) - i;
  }
  words[0] = 0x80000000;
  i = words.length;
  function uint32() {
    if (i === words.length) {
      for (let j = 0; j < words.length; j++) {
        const next = words[(j + 1) % 624];
        const y = (words[j] & 0x80000000) | (next & 0x7fffffff);
        words[j] = words[(j + 397) % 624] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
      }
      i = 0;
    }
    let y = words[i++];
    y ^= y >>> 11;
    y ^= (y << 7) & 0x9d2c5680;
    y ^= (y << 15) & 0xefc60000;
    return (y ^ (y >>> 18)) >>> 0;
  }
  return {
    uniform: () => ((uint32() >>> 5) * 67108864 + (uint32() >>> 6)) / 9007199254740992,
    tone: () => { let k; do { k = uint32() >>> 30; } while (k >= 2); return k; },
  };
}

function svgElement(svg, tag, attrs) {
  const node = svg.ownerDocument.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  return node;
}

const coord = x => x.toFixed(2);

export function addApprovedChristmasTexture(id, svg, layer, firstKeyline) {
  const spec = swatches.get(id);
  if (!spec) return;
  const [index, unit, light, dark, aLight, aDark, density, dotRate, angle, jitter, minLen, maxLen, minStroke, maxStroke] = spec;
  const defs = Array.from(svg.children).find(node => node.localName === 'defs');
  const [x, y, width, height] = (svg.getAttribute('viewBox') || '').trim().split(/[ ,]+/).map(Number);
  if (!defs || !Number.isFinite(x) || !Number.isFinite(y) || !(width > 0 && height > 0)) {
    throw new Error('Missing Christmas border texture geometry');
  }
  const tileW = 27 * unit, tileH = 29 * unit, paths = Array.from({ length: 6 }, () => []);
  const sampler = proofSampler(496729 + index * 12997);
  const uniform = sampler.uniform;
  for (let j = 0; j < density; j++) {
    const px = uniform() * tileW, py = uniform() * tileH;
    const pick = uniform(), weight = pick < .43 ? 0 : pick < .81 ? 1 : 2;
    const tone = sampler.tone();
    const dot = uniform() < dotRate;
    const length = (dot ? .03 + uniform() * .07 : minLen + (maxLen - minLen) * uniform()) * unit;
    const radians = dot ? uniform() * (2 * Math.PI) : (angle - jitter + 2 * jitter * uniform()) * (Math.PI / 180);
    const dx = length * Math.cos(radians), dy = length * Math.sin(radians);
    const xs = [0], ys = [0];
    if (Math.min(px, px + dx) < 0) xs.push(tileW);
    if (Math.max(px, px + dx) > tileW) xs.push(-tileW);
    if (Math.min(py, py + dy) < 0) ys.push(tileH);
    if (Math.max(py, py + dy) > tileH) ys.push(-tileH);
    // Wrap a stroke at the repeat boundary; there must be no seam at the trim.
    for (const sx of xs) for (const sy of ys) {
      paths[3 * tone + weight].push(`M${coord(px + sx)} ${coord(py + sy)}l${coord(dx)} ${coord(dy)}`);
    }
  }
  const pattern = svgElement(svg, 'pattern', { id: PATTERN_ID, width: tileW, height: tileH, patternUnits: 'userSpaceOnUse' });
  for (let i = 0; i < paths.length; i++) {
    pattern.appendChild(svgElement(svg, 'path', {
      d: paths[i].join(''), fill: 'none', stroke: i < 3 ? light : dark,
      'stroke-opacity': i < 3 ? aLight : aDark,
      'stroke-width': coord(unit * (minStroke + (maxStroke - minStroke) * (i % 3) / 2)),
      'stroke-linecap': 'round',
    }));
  }
  defs.appendChild(pattern);
  layer.insertBefore(svgElement(svg, 'rect', { x, y, width, height, fill: `url(#${PATTERN_ID})` }), firstKeyline);
}
