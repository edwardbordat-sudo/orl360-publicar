// Set up event handlers
const reconnectModal = document.getElementById("components-reconnect-modal");
reconnectModal.addEventListener("components-reconnect-state-changed", handleReconnectStateChanged);

const retryButton = document.getElementById("components-reconnect-button");
retryButton.addEventListener("click", retry);

const resumeButton = document.getElementById("components-resume-button");
resumeButton.addEventListener("click", resume);

function handleReconnectStateChanged(event) {
    if (event.detail.state === "show") {
        reconnectModal.showModal();
    } else if (event.detail.state === "hide") {
        reconnectModal.close();
    } else if (event.detail.state === "failed") {
        document.addEventListener("visibilitychange", retryWhenDocumentBecomesVisible);
    } else if (event.detail.state === "rejected") {
        recargar();
    }
}

async function retry() {
    document.removeEventListener("visibilitychange", retryWhenDocumentBecomesVisible);

    try {
        // Reconnect will asynchronously return:
        // - true to mean success
        // - false to mean we reached the server, but it rejected the connection (e.g., unknown circuit ID)
        // - exception to mean we didn't reach the server (this can be sync or async)
        const successful = await Blazor.reconnect();
        if (!successful) {
            // We have been able to reach the server, but the circuit is no longer available.
            // We'll reload the page so the user can continue using the app as quickly as possible.
            const resumeSuccessful = await Blazor.resumeCircuit();
            if (!resumeSuccessful) {
                recargar();
            } else {
                reconnectModal.close();
            }
        }
    } catch (err) {
        // We got an exception, server is currently unavailable
        document.addEventListener("visibilitychange", retryWhenDocumentBecomesVisible);
    }
}

async function resume() {
    try {
        const successful = await Blazor.resumeCircuit();
        if (!successful) {
            recargar();
        }
    } catch {
        reconnectModal.classList.replace("components-reconnect-paused", "components-reconnect-resume-failed");
    }
}

async function retryWhenDocumentBecomesVisible() {
    if (document.visibilityState === "visible") {
        await retry();
    }
}

// Antes de recargar se avisa y se cuentan 15 segundos a la vista: con otra ventana al frente se detiene y al volver sigue donde iba, y no se da por cumplida si el equipo se congela.
let recargando = false;
function recargar() {
    if (recargando) return;
    recargando = true;
    const total = 15000, caja = document.getElementById("orl-recarga");
    if (!caja) { location.reload(); return; }
    let resta = total, tic = Date.now();
    caja.hidden = false;
    reconnectModal.classList.add("orl-recargando");
    if (!reconnectModal.open) reconnectModal.showModal();
    const reloj = setInterval(() => {
        const ahora = Date.now(), espera = document.hidden || !document.hasFocus();
        if (!espera) resta -= Math.min(200, Math.max(0, ahora - tic));
        tic = ahora;
        const n = Math.max(0, Math.ceil(resta / 1000));
        caja.querySelector(".orl-recarga-num").textContent = n;
        caja.querySelector(".orl-recarga-txt").textContent = espera ? "Al volver a esta ventana se recargará en " + n + (n === 1 ? " segundo" : " segundos") : "Se recargará en " + n + (n === 1 ? " segundo" : " segundos");
        caja.querySelector(".orl-recarga-barra > span").style.width = Math.max(0, resta / total * 100) + "%";
        if (n === 0) { clearInterval(reloj); location.reload(); }
    }, 100);
}
