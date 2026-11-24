// Copies the GeoGebra area (never the sidebar) to the clipboard as an image.
export async function captureGgb() {
  const r = document.getElementById('ggb').getBoundingClientRect();
  await window.hexgebra.captureRect({ x: r.x, y: r.y, width: r.width, height: r.height });
}
