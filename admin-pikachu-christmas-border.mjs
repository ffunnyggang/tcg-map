import { addApprovedChristmasTexture } from './admin-pikachu-christmas-texture.mjs?v=20261210-xmas-quiet-finish-v1';

const SVG_NS = 'http://www.w3.org/2000/svg';
const DATA_PREFIX = 'data:image/svg+xml;base64,';
const BLEED_BACKGROUND_PATH = 'M-20 -20H660V910H-20Z';

// The edge function and the underlying edition masters stay unchanged.
// On admin print only, retain the full-bleed fill / material and the continuous
// inner keyline; drop each of the separate corner or midpoint ornaments.
export function simplifiedChristmasPrintBorder(id, imageUrl, innerInsetMm = 0) {
  if (typeof imageUrl !== 'string' || !imageUrl.startsWith(DATA_PREFIX)) {
    throw new Error('크리스마스 테두리를 불러오지 못했어요.');
  }
  const bytes = Uint8Array.from(atob(imageUrl.slice(DATA_PREFIX.length)), ch => ch.charCodeAt(0));
  const svg = new DOMParser().parseFromString(new TextDecoder().decode(bytes), 'image/svg+xml').documentElement;
  if (svg.namespaceURI !== SVG_NS || svg.localName !== 'svg') throw new Error('Invalid Christmas border SVG');
  const gold = id === 'christmas-05-champagne-gold';
  const layers = Array.from(svg.children).filter(el => el.localName === 'g' &&
    (gold || el.getAttribute('clip-path') === 'url(#band)'));
  if (layers.length !== 1) throw new Error('Unexpected Christmas border drawing layer');
  const layer = layers[0];
  const innerLine = el => el.localName === 'rect' && el.getAttribute('fill') === 'none';
  const goldKeylines = el => el.localName === 'g' && el.getAttribute('fill') === 'none' &&
    el.getAttribute('stroke-linejoin') === 'miter' && el.children.length > 0 &&
    Array.from(el.children).every(child => child.localName === 'rect');
  const isBackground = gold
    ? el => el.localName === 'image'
    : el => el.localName === 'path' && el.getAttribute('d') === BLEED_BACKGROUND_PATH;
  const parts = Array.from(layer.children);
  const keepLine = gold ? goldKeylines : innerLine;
  const keylines = parts.filter(keepLine);
  if (!parts.some(isBackground) || !keylines.length) throw new Error('Missing Christmas border material or keyline');
  for (const part of parts) if (!isBackground(part) && !keepLine(part)) part.remove();
  if (innerInsetMm) {
    // Reposition the continuous line(s) with the inner edge; keep the
    // base, the texture phase and the printed stroke widths unchanged.
    const delta = innerInsetMm * (gold ? 16 : 10);
    for (const rect of gold ? Array.from(keylines[0].children) : keylines) {
      for (const [name, offset] of [['x', delta], ['y', delta], ['width', -2*delta], ['height', -2*delta]]) {
        rect.setAttribute(name, String(Number(rect.getAttribute(name)) + offset));
      }
    }
  }
  addApprovedChristmasTexture(id, svg, layer, keylines[0]);

  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
}
