const URL_MODULO = import.meta.env.VITE_MODULO_PAGO_URL as string | undefined;
const ESPERA_MS = 8000;

let promesaCarga: Promise<void> | null = null;

export function cargarModuloPago(): Promise<void> {
  if (customElements.get('modulo-pago')) {
    return Promise.resolve();
  }

  if (!URL_MODULO) {
    return Promise.reject(new Error('Falta configurar VITE_MODULO_PAGO_URL.'));
  }

  if (promesaCarga) {
    return promesaCarga;
  }

  promesaCarga = new Promise<void>((listo, falla) => {
    const script = document.createElement('script');
    script.type = 'module';
    script.src = URL_MODULO;

    const reloj = setTimeout(() => {
      promesaCarga = null;
      falla(new Error('No respondió ' + URL_MODULO));
    }, ESPERA_MS);

    script.onerror = () => {
      clearTimeout(reloj);
      promesaCarga = null;
      falla(new Error('No cargó ' + URL_MODULO));
    };

    customElements.whenDefined('modulo-pago').then(() => {
      clearTimeout(reloj);
      listo();
    });

    document.head.append(script);
  });

  return promesaCarga;
}