// Registra hacia dónde va la navegación para que las transiciones entre
// pantallas de acceso se muevan en el sentido correcto.
// Los enlaces indican data-dir="avance" o data-dir="retroceso". El botón
// Atrás del navegador cuenta como retroceso.
export function registrarDireccionNavegacion() {
  document.addEventListener('click', (e) => {
    const enlace = e.target.closest?.('a[data-dir]');
    if (enlace) document.documentElement.dataset.navDir = enlace.dataset.dir;
  }, true);
  window.addEventListener('popstate', () => {
    document.documentElement.dataset.navDir = 'retroceso';
  });
}
