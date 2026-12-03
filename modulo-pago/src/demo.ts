import "./modulo-pago";

const lista = document.getElementById("eventos")!;
let primero = true;

function registrar(evento: Event) {
  const custom = evento as CustomEvent;
  if (primero) {
    lista.innerHTML = "";
    primero = false;
  }
  const li = document.createElement("li");
  li.textContent = `${custom.type}: ${JSON.stringify(custom.detail)}`;
  lista.prepend(li);
}

document.addEventListener("pago-completado", registrar);
document.addEventListener("pago-rechazado", registrar);