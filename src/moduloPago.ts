
let cargaModuloPago: Promise<void> | null = null;

export async function cargarModuloPago(): Promise<void> {
  if (typeof window === 'undefined' || !window.customElements) {
    throw new Error(
      'El módulo de pago necesita ejecutarse en el navegador.'
    );
  }

  // Si ya está registrado, no volver a cargarlo.
  if (customElements.get('modulo-pago')) {
    return;
  }

  // Evitar cargas simultáneas.
  if (!cargaModuloPago) {
    cargaModuloPago = import('../modulo-pago/src/modulo-pago')
      .then(() => {
        const componente = customElements.get('modulo-pago');

        if (!componente) {
          throw new Error(
            'El archivo se cargó, pero no registró el componente modulo-pago.'
          );
        }
      })
      .catch((error) => {
        cargaModuloPago = null;
        console.error('Error al importar el módulo de pago:', error);
        throw error;
      });
  }

  await cargaModuloPago;
}
