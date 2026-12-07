import { LitElement, html, css } from "lit";

const CUPONES: Record<string, number> = {
  BIENVENIDA10: 0.1,
};

type EstadoPago = "formulario" | "procesando" | "aprobado" | "rechazado";

export class ModuloPago extends LitElement {
  static properties = {
    titular: { state: true },
    numero: { state: true },
    vencimiento: { state: true },
    codigo: { state: true },
    errorTitular: { state: true },
    monto: { type: Number },
    pedido: { type: String },
    cupon: { type: String },
    estado: { state: true },
    errorNumero: { state: true },
    errorVencimiento: { state: true },
    errorCodigo: { state: true },
    mensaje: { state: true },
  };

  declare titular: string;
  declare numero: string;
  declare vencimiento: string;
  declare codigo: string;
  declare errorTitular: string;
  declare monto: number;
  declare pedido: string;
  declare cupon: string;
  declare estado: EstadoPago;
  declare errorNumero: string;
  declare errorVencimiento: string;
  declare errorCodigo: string;
  declare mensaje: string;

  constructor() {
    super();

    this.titular = "";
    this.numero = "";
    this.vencimiento = "";
    this.codigo = "";
    this.errorTitular = "";
    this.monto = 0;
    this.pedido = "";
    this.cupon = "";
    this.estado = "formulario";
    this.errorNumero = "";
    this.errorVencimiento = "";
    this.errorCodigo = "";
    this.mensaje = "";
  }

  private get descuento(): number {
    const clave = (this.cupon ?? "").trim().toUpperCase();
    return CUPONES[clave] ?? 0;
  }

  private get cuponValido(): string | null {
    const clave = (this.cupon ?? "").trim().toUpperCase();
    return CUPONES[clave] ? clave : null;
  }

  private get total(): number {
    const bruto = Number.isFinite(this.monto) ? this.monto : 0;
    return Math.round(bruto * (1 - this.descuento) * 100) / 100;
  }

  private formatear(valor: number): string {
    return "$" + valor.toFixed(2);
  }

  private avisar(nombre: string, detalle: object): void {
    this.dispatchEvent(
      new CustomEvent(nombre, {
        detail: detalle,
        bubbles: true,
        composed: true,
      })
    );
  }

  private async pagar(evento: Event): Promise<void> {
    evento.preventDefault();

    if (this.estado === "procesando") return;

    this.errorTitular = "";
    this.errorNumero = "";
    this.errorVencimiento = "";
    this.errorCodigo = "";

    const titular = this.titular.trim();
    const digitos = this.numero.replace(/\s+/g, "");
    const vencimiento = this.vencimiento.trim();
    const codigo = this.codigo.trim();

    if (titular.length < 3) {
      this.errorTitular = "Ingrese el nombre del titular.";
    } else if (!/^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]+$/.test(titular)) {
      this.errorTitular = "Ingrese un nombre válido.";
    }

    if (!/^\d{16}$/.test(digitos)) {
      this.errorNumero = "Escriba los 16 dígitos de una tarjeta de prueba.";
    } else if (
      digitos !== "4242424242424242" &&
      digitos !== "4000000000000002"
    ) {
      this.errorNumero =
        "Tarjeta no permitida. Utilice exclusivamente las tarjetas ficticias indicadas.";
    }

    const coincidencia = vencimiento.match(/^(0[1-9]|1[0-2])\/(\d{2})$/);

    if (!coincidencia) {
      this.errorVencimiento = "Use el formato MM/AA, por ejemplo 12/30.";
    } else {
      const mes = Number(coincidencia[1]);
      const anio = 2000 + Number(coincidencia[2]);
      const ahora = new Date();
      const anioActual = ahora.getFullYear();
      const mesActual = ahora.getMonth() + 1;

      if (
        anio < anioActual ||
        (anio === anioActual && mes < mesActual)
      ) {
        this.errorVencimiento = "La fecha de prueba está vencida.";
      }
    }

    if (!/^\d{3,4}$/.test(codigo)) {
      this.errorCodigo = "Escriba 3 o 4 números ficticios.";
    }

    const primero = this.errorTitular
      ? "titular"
      : this.errorNumero
        ? "numero"
        : this.errorVencimiento
          ? "vencimiento"
          : this.errorCodigo
            ? "codigo"
            : null;

    if (primero) {
      await this.updateComplete;
      this.renderRoot
        .querySelector<HTMLInputElement>("#" + primero)
        ?.focus();
      return;
    }

    this.estado = "procesando";
    this.mensaje = "Procesando el pago de prueba...";

    // Simulación local: no se conecta con bancos ni pasarelas reales.
    await new Promise((resolve) => setTimeout(resolve, 1500));

    // Tarjeta ficticia aprobada.
    if (digitos === "4242424242424242") {
      const referencia =
        "SIM-" + Date.now().toString(36).toUpperCase();

      this.estado = "aprobado";

      this.mensaje =
        `Pago aprobado: ${this.formatear(this.total)}. Referencia ${referencia}.`;

      this.avisar("pago-completado", {
        pedido: this.pedido,
        monto: this.total,
        cupon: this.cuponValido,
        referencia,
      });
    } else {
      // Tarjeta ficticia rechazada.
      const motivo =
        "Tarjeta de prueba rechazada por la pasarela simulada.";

      this.estado = "rechazado";
      this.mensaje = "Pago rechazado: " + motivo;

      this.avisar("pago-rechazado", {
        pedido: this.pedido,
        motivo,
      });
    }

    // Los datos de tarjeta no se conservan después del intento.
    this.numero = "";
    this.vencimiento = "";
    this.codigo = "";
    this.titular = "";
  }

  private reintentar(): void {
    this.estado = "formulario";
    this.mensaje = "";
    this.errorTitular = "";
    this.errorNumero = "";
    this.errorVencimiento = "";
    this.errorCodigo = "";
  }

  render() {
    const ocupado = this.estado === "procesando";
    const cuponIngresado = (this.cupon ?? "").trim();

    return html`
      <section class="tarjeta" aria-labelledby="titulo-pago">

        <div class="encabezado">
          <h3 id="titulo-pago">Pago de membresía</h3>
          <span class="etiqueta">SIMULACIÓN</span>
        </div>

        <p class="nota">
          Este es un formulario de demostración.
          No introduzca tarjetas reales.
        </p>

        <div class="tarjetas-prueba">
          <div>
            <strong>Tarjeta aprobada</strong>
            <code>4242 4242 4242 4242</code>
          </div>

          <div>
            <strong>Tarjeta rechazada</strong>
            <code>4000 0000 0000 0002</code>
          </div>
        </div>

        <dl class="resumen">

          <div>
            <dt>Concepto</dt>
            <dd>${this.pedido || "Suscripción gimnasio"}</dd>
          </div>

          <div>
            <dt>Subtotal</dt>
            <dd>${this.formatear(this.monto)}</dd>
          </div>

          ${this.cuponValido
            ? html`
                <div class="descuento">
                  <dt>Cupón (${this.cuponValido})</dt>
                  <dd>
                    -${this.formatear(this.monto - this.total)}
                  </dd>
                </div>
              `
            : cuponIngresado
              ? html`
                  <div class="aviso-cupon">
                    <dt>Cupón</dt>
                    <dd>
                      Cupón no válido. Se cobra el monto completo.
                    </dd>
                  </div>
                `
              : ""}

          <div class="total">
            <dt>Total a pagar</dt>
            <dd>${this.formatear(this.total)}</dd>
          </div>

        </dl>

        ${this.estado === "aprobado"
          ? html`
              <div class="resultado ok" role="status">
                <strong>¡Pago aprobado!</strong>
                <p>${this.mensaje}</p>
                <p>Tu pago de demostración fue procesado correctamente.</p>
              </div>

              <button
                type="button"
                class="secundario"
                @click=${this.reintentar}
              >
                Volver al formulario
              </button>
            `
          : html`
              <form @submit=${this.pagar} novalidate>

                <div class="campo">
                  <label for="titular">Nombre del titular</label>

                  <input
                    id="titular"
                    type="text"
                    autocomplete="off"
                    placeholder="NOMBRE Y APELLIDO"
                    .value=${this.titular}
                    ?disabled=${ocupado}
                    aria-invalid=${this.errorTitular ? "true" : "false"}
                    aria-describedby="error-titular"
                    @input=${(e: Event) => {
                      this.titular = (
                        e.target as HTMLInputElement
                      ).value;
                    }}
                  />

                  <span id="error-titular" class="error" role="alert">
                    ${this.errorTitular}
                  </span>
                </div>

                <div class="campo">
                  <label for="numero">Número de tarjeta ficticia</label>

                  <input
                    id="numero"
                    type="text"
                    inputmode="numeric"
                    maxlength="19"
                    autocomplete="off"
                    placeholder="4242 4242 4242 4242"
                    .value=${this.numero}
                    ?disabled=${ocupado}
                    aria-invalid=${this.errorNumero ? "true" : "false"}
                    aria-describedby="ayuda-numero error-numero"
                    @input=${(e: Event) => {
                      this.numero = (
                        e.target as HTMLInputElement
                      ).value;
                    }}
                  />

                  <span id="ayuda-numero" class="ayuda">
                    Introduzca una de las dos tarjetas de prueba.
                  </span>

                  <span id="error-numero" class="error" role="alert">
                    ${this.errorNumero}
                  </span>
                </div>

                <div class="fila">

                  <div class="campo">
                    <label for="vencimiento">Vencimiento</label>

                    <input
                      id="vencimiento"
                      type="text"
                      maxlength="5"
                      autocomplete="off"
                      placeholder="12/30"
                      .value=${this.vencimiento}
                      ?disabled=${ocupado}
                      aria-invalid=${this.errorVencimiento ? "true" : "false"}
                      aria-describedby="ayuda-venc error-venc"
                      @input=${(e: Event) => {
                        this.vencimiento = (
                          e.target as HTMLInputElement
                        ).value;
                      }}
                    />

                    <span id="ayuda-venc" class="ayuda">
                      Formato MM/AA.
                    </span>

                    <span id="error-venc" class="error" role="alert">
                      ${this.errorVencimiento}
                    </span>
                  </div>

                  <div class="campo">
                    <label for="codigo">Código CVV ficticio</label>

                    <input
                      id="codigo"
                      type="text"
                      inputmode="numeric"
                      maxlength="4"
                      autocomplete="off"
                      placeholder="123"
                      .value=${this.codigo}
                      ?disabled=${ocupado}
                      aria-invalid=${this.errorCodigo ? "true" : "false"}
                      aria-describedby="ayuda-cod error-cod"
                      @input=${(e: Event) => {
                        this.codigo = (
                          e.target as HTMLInputElement
                        ).value;
                      }}
                    />

                    <span id="ayuda-cod" class="ayuda">
                      3 o 4 dígitos ficticios.
                    </span>

                    <span id="error-cod" class="error" role="alert">
                      ${this.errorCodigo}
                    </span>
                  </div>

                </div>

                <button type="submit" ?disabled=${ocupado}>
                  ${ocupado
                    ? "Procesando pago..."
                    : `Pagar ${this.formatear(this.total)}`}
                </button>

                ${this.estado === "rechazado"
                  ? html`
                      <button
                        type="button"
                        class="secundario"
                        @click=${this.reintentar}
                      >
                        Intentar nuevamente
                      </button>
                    `
                  : ""}

              </form>

              <p
                class="resultado ${this.estado === "rechazado" ? "mal" : ""}"
                role="status"
              >
                ${this.mensaje}
              </p>
            `}

      </section>
    `;
  }

  static styles = css`
    :host {
      display: block;
      font-family: system-ui, -apple-system, sans-serif;
      color: #f3f4f6;
    }

    .tarjeta {
      background: #18181b;
      border: 2px solid #7c3aed;
      border-radius: 12px;
      padding: 1.25rem;
      max-width: 480px;
      margin: auto;
    }

    .encabezado {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    h3 {
      margin: 0 0 0.5rem;
      color: #e9d5ff;
      font-size: 1.2rem;
    }

    .etiqueta {
      background: #3b0764;
      color: #e9d5ff;
      padding: 5px 9px;
      border-radius: 20px;
      font-size: 0.7rem;
      font-weight: bold;
    }

    .nota {
      font-size: 0.88rem;
      color: #d1d5db;
      line-height: 1.5;
    }

    .tarjetas-prueba {
      background: #27272a;
      padding: 12px;
      border-radius: 8px;
      margin-bottom: 15px;
      display: grid;
      gap: 12px;
    }

    .tarjetas-prueba div {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    code {
      background: #3f3f46;
      padding: 5px;
      border-radius: 4px;
      color: #fde68a;
      width: fit-content;
    }

    .resumen {
      background: #27272a;
      padding: 0.75rem;
      border-radius: 6px;
      margin: 0 0 1rem;
    }

    .resumen > div {
      display: flex;
      justify-content: space-between;
      gap: 0.75rem;
      padding: 0.35rem 0;
    }

    dt {
      color: #d1d5db;
    }

    dd {
      margin: 0;
      font-weight: bold;
      text-align: right;
    }

    .descuento dd {
      color: #86efac;
    }

    .aviso-cupon dd {
      color: #fde68a;
      font-weight: normal;
      font-size: 0.85rem;
    }

    .total {
      border-top: 1px solid #3f3f46;
      margin-top: 0.35rem;
      padding-top: 0.6rem !important;
      font-size: 1.05rem;
    }

    .campo {
      margin-bottom: 0.85rem;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .fila {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.75rem;
    }

    label {
      font-weight: bold;
      margin-bottom: 0.3rem;
      font-size: 0.92rem;
    }

    input {
      box-sizing: border-box;
      width: 100%;
      padding: 0.65rem;
      background: #27272a;
      border: 1px solid #52525b;
      border-radius: 5px;
      color: #ffffff;
      font-size: 1rem;
    }

    input:focus-visible,
    button:focus-visible {
      outline: 3px solid #c4b5fd;
      outline-offset: 2px;
    }

    input:disabled {
      opacity: 0.6;
    }

    .ayuda {
      font-size: 0.8rem;
      color: #9ca3af;
      margin-top: 0.2rem;
    }

    .error {
      font-size: 0.85rem;
      color: #fca5a5;
      font-weight: bold;
      margin-top: 0.2rem;
      min-height: 1.1em;
    }

    button {
      width: 100%;
      background: #7c3aed;
      color: #ffffff;
      border: none;
      padding: 0.8rem 1.2rem;
      border-radius: 6px;
      font-weight: bold;
      font-size: 1rem;
      cursor: pointer;
      margin-top: 0.5rem;
    }

    button:hover:not(:disabled) {
      background: #6d28d9;
    }

    button:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    button.secundario {
      background: #3f3f46;
    }

    .resultado {
      margin: 0.9rem 0 0;
      font-weight: bold;
      min-height: 1.3em;
    }

    .resultado.ok {
      background: #14532d;
      color: #bbf7d0;
      padding: 0.9rem;
      border-radius: 6px;
      margin-bottom: 0.8rem;
    }

    .resultado.mal {
      color: #fca5a5;
    }

    @media (max-width: 400px) {
      .fila {
        grid-template-columns: 1fr;
        gap: 0;
      }
    }
  `;
}

if (!customElements.get("modulo-pago")) {
  customElements.define("modulo-pago", ModuloPago);
}