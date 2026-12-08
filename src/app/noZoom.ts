/**
 * Empêche le zoom du navigateur sur TOUTES les pages (le jeu se comporte comme une application).
 * Le CSS (touch-action) et la balise viewport ne suffisent pas partout :
 * - Safari (iPhone, iPad) ignore « user-scalable=no » et applique mal « touch-action » au pincement ;
 * - Chrome Android ignore la balise viewport si l'option d'accessibilité « Forcer le zoom » est activée.
 * On annule donc directement les gestes à plusieurs doigts, sans toucher au défilement à un doigt.
 */
export function blockZoom(): void {
  const options: AddEventListenerOptions = { passive: false };

  // Pincement à deux doigts (ou plus) : annulé sur tous les navigateurs tactiles.
  const multiTouch = (e: TouchEvent) => {
    if (e.touches.length > 1) e.preventDefault();
  };
  document.addEventListener('touchstart', multiTouch, options);
  document.addEventListener('touchmove', multiTouch, options);

  // Événements propres à Safari pendant un pincement.
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
    document.addEventListener(type, (e) => e.preventDefault(), options);
  }

  // Pincement au pavé tactile d'un ordinateur (transmis comme Ctrl + molette).
  window.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey) e.preventDefault();
    },
    options,
  );
}
