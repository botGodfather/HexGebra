// Small line icons (inline SVG, drawn in currentColor): one per question card, one per regression
// model and the steps of the "Ferdig" window. Each is a 28 × 20 picture of what the question does.
const SVG = (body, { w = 28, h = 20 } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const dot = (x, y) => `<circle cx="${x}" cy="${y}" r="1.9" fill="currentColor" stroke="none"/>`;
const AXES = '<path d="M3 2v16h23" stroke-width="1.1" opacity=".45"/>';
const HILL = 'M4 16 C9 2, 15 2, 25 13';

export const QUESTION_ICONS = {
  // 1 Tegn grafen
  tegn: SVG(`${AXES}<path d="M4 16 C10 4, 16 14, 25 3"/>`),
  // 2 y-verdien når x = …: a vertical line to the graph
  verdi: SVG(`${AXES}<path d="M4 15 C10 10, 17 7, 25 3"/><path d="M15 18V8" stroke-dasharray="2 2"/>${dot(15, 8)}`),
  // 3 Når er f(x) lik …: a horizontal line and two crossings
  losning: SVG(`${AXES}<path d="${HILL}"/><path d="M3 8h23" stroke-dasharray="2 2"/>${dot(7.1, 8)}${dot(19.2, 8)}`),
  // 4 over/under: the part of the graph above a line, thicker
  ulikhet: SVG(`${AXES}<path d="${HILL}"/><path d="M3 10h23" stroke-dasharray="2 2"/><path d="M6.6 10 C9.5 4, 15 4, 20.5 10" stroke-width="3"/>`),
  // 5 Høyeste / laveste verdi: a top point
  ekstrem: SVG(`${AXES}<path d="${HILL}"/>${dot(12, 5.6)}`),
  // Stigningstall: a line through two points with its slope triangle
  stigning: SVG(`${AXES}<path d="M5 16L25 4"/>${dot(9, 13.6)}${dot(20, 7)}<path d="M9 13.6h11v-6.6" stroke-dasharray="2 1.6" stroke-width="1.2"/>`),
  // Gjennomsnittlig vekstfart: a line through two points of the graph
  snittvekst: SVG(`${AXES}<path d="M4 16 C12 15, 18 10, 25 3"/><path d="M5 17L26 5"/>${dot(9, 14.7)}${dot(21, 7.9)}`),
  // 7 Momentan vekstfart: a tangent
  momentan: SVG(`${AXES}<path d="M4 16 C12 15, 18 10, 25 3"/><path d="M10 17.5L26 7.5"/>${dot(17.5, 11.4)}`),
  // 8 Når er to grafer like: two graphs crossing
  skjaering: SVG(`${AXES}<path d="M4 15 C10 13, 18 8, 25 3"/><path d="M4 5 C11 8, 17 11, 25 14"/>${dot(14.6, 9.7)}`),
  // 9 Funksjon fra to punkter
  topunkt: SVG(`${AXES}<path d="M4 16L25 4"/>${dot(9, 13.1)}${dot(20, 6.9)}`),
  // 10 Regresjon: points and a fitted curve
  regresjon: SVG(`${AXES}<path d="M4 16 C12 15, 18 11, 25 3"/>${dot(7, 13.5)}${dot(12, 15)}${dot(16, 11)}${dot(20, 10)}${dot(23, 4.5)}`),
  // 11 Er modellen god: the deviations from the model
  modell: SVG(`${AXES}<path d="M4 15 C12 14, 18 10, 25 4"/>${dot(9, 11)}<path d="M9 11v3.4" stroke-width="1"/>${dot(16, 14)}<path d="M16 14v-2.5" stroke-width="1"/>${dot(22, 4.5)}<path d="M22 4.5v2" stroke-width="1"/>`),
  // 12 Systematisk oversikt: a table with a marked row
  oversikt: SVG('<rect x="3" y="2" width="22" height="16" rx="1.5"/><path d="M3 7h22M3 12h22M11 2v16"/><rect x="3.8" y="7.8" width="20.4" height="3.4" fill="currentColor" stroke="none" opacity=".3"/>'),
  // 13 Vekstfaktor og prosent
  vekst: SVG(`${AXES}<path d="M4 15 C12 14, 19 10, 24 3"/><path d="M20.5 3.5h4v4"/><text x="5" y="9" font-size="7" font-family="Arial" fill="currentColor" stroke="none" font-weight="700">%</text>`),
  // 14 To ukjente: two lines and their crossing (x, y)
  likningssett: SVG(`${AXES}<path d="M4 16L25 4"/><path d="M4 6L25 15"/>${dot(14, 10.3)}`),
};

export const MODEL_ICONS = {
  'lineær': SVG(`${AXES}<path d="M4 15L25 4"/>`),
  eksponentiell: SVG(`${AXES}<path d="M4 15.5 C13 15, 19 12, 25 3"/>`),
  andregrad: SVG(`${AXES}<path d="M4 4 C9 18, 19 18, 24 4"/>`),
  potens: SVG(`${AXES}<path d="M4 16 C6 9, 12 6, 25 4.5"/>`),
  auto: SVG(`${AXES}<path d="M4 15L25 4" opacity=".55"/><path d="M4 15.5 C13 15, 19 12, 25 3"/><path d="M19 15l2 2 4-4" stroke-width="1.8"/>`),
};

export const STEP_ICONS = {
  screenshot: SVG('<rect x="3" y="5" width="22" height="13" rx="2"/><path d="M10 5l1.5-2.5h5L18 5"/><circle cx="14" cy="11.5" r="3.4"/>'),
  copy: SVG('<rect x="9" y="5" width="12" height="13" rx="1.5"/><path d="M6 14V3.5A1.5 1.5 0 0 1 7.5 2H17"/>'),
  underline: SVG('<path d="M9 3v6a5 5 0 0 0 10 0V3"/><path d="M7 17.5h14" stroke-width="2"/>'),
};

// An icon element (a span holding the SVG), for h()/append.
export function icon(svg, className = 'icon') {
  const el = document.createElement('span');
  el.className = className;
  el.innerHTML = svg;
  return el;
}
