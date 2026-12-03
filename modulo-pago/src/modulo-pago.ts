import { LitElement, html, css } from "lit";

const CUPONES: Record<string, number> = {
  BIENVENIDA10: 0.1,
};

type EstadoPago = "formulario" | "procesando" | "aprobado" | "rechazado";

export class ModuloPago extends LitElement {
  static properties = {
    monto: { type: Number },
    pedido: { type: String },
    cupon: { type: String },
    estado: { state: true },
    errorNumero: { state: true },
    errorVencimiento: { state: true },
    errorCodigo: { state: true },
    mensaje: { state: true },
  };

  declare monto: number;
  declare pedido: string;
  declare cupon: string;
  declare estado: EstadoPago;
  declare errorNumero: string;
  declare errorVencimiento: string;
  declare errorCodigo: string;
  declare mensaje: string;

  private numero = "";
  private vencimiento = "";
  private codigo = "";

  constructor() {
    super();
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
    return "$" + valor.toFixed(2).replace(".", ",");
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
    this.errorNumero = "";
    this.errorVencimiento = "";
    this.errorCodigo = "";

    const digitos = this.numero.replace(/\s+/g, "");
    if (!/^\d{16}$/.test(digitos)) {
      this.errorNumero = "Escriba los 16 dígitos de una tarjeta de prueba.";
    }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(this.vencimiento.trim())) {
      this.errorVencimiento = "Use el formato MM/AA, por ejemplo 12/30.";
    }
    if (!/^\d{3,4}$/.test(this.codigo.trim())) {
      this.errorCodigo = "Escriba 3 o 4 números.";
    }

    const primero = this.errorNumero
      ? "numero"
      : this.errorVencimiento
        ? "vencimiento"
        : this.errorCodigo
          ? "codigo"
          : null;

    if (primero) {
      await this.updateComplete;
      this.renderRoot.querySelector<HTMLInputElement>("#" + primero)?.focus();
      return;
    }

    if (digitos !== "4242424242424242" && digitos !== "4000000000000002") {
      this.errorNumero =
        "Este módulo es una pasarela simulada: no acepta tarjetas reales. Use 4242 4242 4242 4242 o 4000 0000 0000 0002.";
      await this.updateComplete;
      this.renderRoot.querySelector<HTMLInputElement>("#numero")?.focus();
      return;
    }

    this.estado = "procesando";
    this.mensaje = "Procesando el pago de prueba...";
    await new Promise((r) => setTimeout(r, 1500));

    if (digitos === "4242424242424242") {
      const referencia = "SIM-" + Date.now().toString(36).toUpperCase();
      this.estado = "aprobado";
      this.mensaje = `Pago aprobado: ${this.formatear(this.total)}. Referencia ${referencia}.`;
      this.avisar("pago-completado", {
        pedido: this.pedido,
        monto: this.total,
        cupon: this.cuponValido,
        referencia,
      });
    } else {
      const motivo = "Tarjeta de prueba rechazada por la pasarela simulada.";
      this.estado = "rechazado";
      this.mensaje = "Pago rechazado: " + motivo;
      this.avisar("pago-rechazado", {
        pedido: this.pedido,
        motivo,
      });
    }
  }

  private reintentar(): void {
    this.estado = "formulario";
    this.mensaje = "";
  }

  render() {
    const ocupado = this.estado === "procesando";
    const cuponIngresado = (this.cupon ?? "").trim();

    return html`
      <section class="tarjeta" aria-labelledby="titulo-pago">
        <h3 id="titulo-pago">Pago de prueba — Membresía</h3>
        <p class="nota">
          Pasarela simulada (no use tarjetas reales). Prueba aprobada:
          <code>4242 4242 4242 4242</code> · Rechazada:
          <code>4000 0000 0000 0002</code>.
        </p>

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
                  <dt>Cupón (${this.cuponValido} -10%)</dt>
                  <dd>-${this.formatear(this.monto - this.total)}</dd>
                </div>
              `
            : cuponIngresado
              ? html`
                  <div class="aviso-cupon">
                    <dt>Cupón</dt>
                    <dd>El cupón «${cuponIngresado}» no es válido: se cobra el monto completo.</dd>
                  </div>
                `
              : ""}
          <div class="total">
            <dt>Total a pagar</dt>
            <dd>${this.formatear(this.total)}</dd>
          </div>
        </dl>

        ${this.estado === "aprobado"
          ? html`<p class="resultado ok" role="status">${this.mensaje}</p>`
          : html`
              <form @submit=${this.pagar} novalidate>
                <div class="campo">
                  <label for="numero">Número de tarjeta de prueba</label>
                  <input
                    id="numero"
                    type="text"
                    inputmode="numeric"
                    autocomplete="off"
                    placeholder="4242 4242 4242 4242"
                    .value=${this.numero}
                    ?disabled=${ocupado}
                    aria-invalid=${this.errorNumero ? "true" : "false"}
                    aria-describedby="ayuda-numero error-numero"
                    @input=${(e: Event) => {
                      this.numero = (e.target as HTMLInputElement).value;
                    }}
                  />
                  <span id="ayuda-numero" class="ayuda">16 dígitos de tarjeta simulada.</span>
                  <span id="error-numero" class="error" role="alert">${this.errorNumero}</span>
                </div>

                <div class="fila">
                  <div class="campo">
                    <label for="vencimiento">Vencimiento</label>
                    <input
                      id="vencimiento"
                      type="text"
                      autocomplete="off"
                      placeholder="12/30"
                      .value=${this.vencimiento}
                      ?disabled=${ocupado}
                      aria-invalid=${this.errorVencimiento ? "true" : "false"}
                      aria-describedby="ayuda-venc error-venc"
                      @input=${(e: Event) => {
                        this.vencimiento = (e.target as HTMLInputElement).value;
                      }}
                    />
                    <span id="ayuda-venc" class="ayuda">Formato MM/AA.</span>
                    <span id="error-venc" class="error" role="alert">${this.errorVencimiento}</span>
                  </div>

                  <div class="campo">
                    <label for="codigo">Código CVV</label>
                    <input
                      id="codigo"
                      type="text"
                      inputmode="numeric"
                      autocomplete="off"
                      placeholder="123"
                      .value=${this.codigo}
                      ?disabled=${ocupado}
                      aria-invalid=${this.errorCodigo ? "true" : "false"}
                      aria-describedby="ayuda-cod error-cod"
                      @input=${(e: Event) => {
                        this.codigo = (e.target as HTMLInputElement).value;
                      }}
                    />
                    <span id="ayuda-cod" class="ayuda">3 o 4 dígitos.</span>
                    <span id="error-cod" class="error" role="alert">${this.errorCodigo}</span>
                  </div>
                </div>

                <button type="submit" ?disabled=${ocupado}>
                  ${ocupado ? "Procesando..." : `Pagar ${this.formatear(this.total)}`}
                </button>

                ${this.estado === "rechazado"
                  ? html`
                      <button type="button" class="secundario" @click=${this.reintentar}>
                        Intentar con otra tarjeta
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
      border-radius: 8px;
      padding: 1.25rem;
      max-width: 480px;
    }
    h3 {
      margin: 0 0 0.5rem 0;
      color: #e9d5ff;
      font-size: 1.15rem;
    }
    .nota {
      font-size: 0.88rem;
      color: #d1d5db;
      margin: 0 0 1rem 0;
      line-height: 1.4;
    }
    code {
      background: #27272a;
      padding: 2px 5px;
      border-radius: 4px;
      color: #fde68a;
    }
    .resumen {
      background: #27272a;
      padding: 0.75rem;
      border-radius: 6px;
      margin: 0 0 1rem 0;
    }
    .resumen > div {
      display: flex;
      justify-content: space-between;
      gap: 0.75rem;
      padding: 0.25rem 0;
    }
    dt {
      color: #d1d5db;
    }
    dd {
      margin: 0;
      font-weight: bold;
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
      padding-top: 0.45rem;
      font-size: 1.05rem;
    }
    .campo {
      margin-bottom: 0.85rem;
      display: flex;
      flex-direction: column;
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
      padding: 0.55rem;
      background: #27272a;
      border: 1px solid #52525b;
      border-radius: 4px;
      color: #ffffff;
      font-size: 1rem;
    }
    input:focus-visible,
    button:focus-visible {
      outline: 3px solid #c4b5fd;
      outline-offset: 2px;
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
      background: #7c3aed;
      color: #ffffff;
      border: none;
      padding: 0.7rem 1.2rem;
      border-radius: 6px;
      font-weight: bold;
      font-size: 1rem;
      cursor: pointer;
      margin-right: 0.5rem;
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
      margin: 0.9rem 0 0 0;
      font-weight: bold;
      min-height: 1.3em;
    }
    .resultado.ok {
      background: #14532d;
      color: #bbf7d0;
      padding: 0.75rem;
      border-radius: 6px;
    }
    .resultado.mal {
      color: #fca5a5;
    }
  `;
}

if (!customElements.get("modulo-pago")) {
  customElements.define("modulo-pago", ModuloPago);
}