const canvas = document.getElementById("juego");
const ctx = canvas.getContext("2d");

let ancho = 0;
let alto = 0;
let dpr = 1;

function ajustar() {
    const anteriorAncho = ancho || window.innerWidth;
    ancho = window.innerWidth;
    alto = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(ancho * dpr);
    canvas.height = Math.round(alto * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (nave) {
        nave.x = Math.max(25, Math.min(ancho - 25, nave.x * (ancho / anteriorAncho)));
        nave.y = alto - Math.max(100, alto * 0.13);
    }
    crearEstrellas();
}

window.addEventListener("resize", ajustar);

let nave = null;
let balas = [];
let enemigos = [];
let estrellas = [];
let explosiones = [];

let puntos = 0;
let vidas = 3;
let record = Number(localStorage.getItem("foodgoRecord")) || 0;

let jugando = false;
let ultimoTiempo = 0;
let ultimoDisparo = 0;
let ultimoEnemigo = 0;
let teclas = {};

let movimiento = 0;
let disparoTactil = false;
let objetivoX = null;
let audioContext = null;
let frameSolicitado = false;

document.getElementById("record").textContent = record;

function crearEstrellas() {
    estrellas = [];
    for (let i = 0; i < 100; i++) {
        estrellas.push({
            x: Math.random() * ancho,
            y: Math.random() * alto,
            tamaño: Math.random() * 2 + 0.5,
            velocidad: Math.random() * 1.5 + 0.3
        });
    }
}

function dibujarEstrellas(delta) {
    ctx.fillStyle = "white";
    estrellas.forEach(e => {
        ctx.globalAlpha = Math.random() * 0.5 + 0.5;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.tamaño, 0, Math.PI * 2);
        ctx.fill();

        e.y += e.velocidad * delta;
        if (e.y > alto) {
            e.y = 0;
            e.x = Math.random() * ancho;
        }
    });
    ctx.globalAlpha = 1;
}

function crearNave() {
    nave = {
        x: ancho / 2,
        y: alto - Math.max(100, alto * 0.13),
        velocidad: Math.max(5, Math.min(9, ancho * 0.015)),
        tamaño: 22
    };
    objetivoX = nave.x;
}

function dibujarNave() {
    if (!nave) return;

    ctx.save();
    ctx.shadowBlur = 25;
    ctx.shadowColor = "#00d9ff";
    ctx.fillStyle = "#00d9ff";

    ctx.beginPath();
    ctx.moveTo(nave.x, nave.y - 25);
    ctx.lineTo(nave.x - 22, nave.y + 22);
    ctx.lineTo(nave.x, nave.y + 12);
    ctx.lineTo(nave.x + 22, nave.y + 22);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "white";
    ctx.beginPath();
    ctx.arc(nave.x, nave.y, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ff8c00";
    ctx.beginPath();
    ctx.moveTo(nave.x - 8, nave.y + 17);
    ctx.lineTo(nave.x, nave.y + 38 + Math.random() * 10);
    ctx.lineTo(nave.x + 8, nave.y + 17);
    ctx.fill();

    ctx.restore();
}

function disparar() {
    const ahora = performance.now();
    if (!nave || ahora - ultimoDisparo < 190) return;

    ultimoDisparo = ahora;
    balas.push({
        x: nave.x,
        y: nave.y - 25,
        velocidad: 11
    });
}

function dibujarBalas(delta) {
    for (let i = balas.length - 1; i >= 0; i--) {
        const b = balas[i];
        b.y -= b.velocidad * delta;

        ctx.save();
        ctx.shadowBlur = 15;
        ctx.shadowColor = "#00ffff";
        ctx.fillStyle = "#00ffff";
        ctx.fillRect(b.x - 3, b.y, 6, 18);
        ctx.restore();

        if (b.y < -25) balas.splice(i, 1);
    }
}

function crearEnemigo() {
    enemigos.push({
        x: Math.random() * (ancho - 70) + 35,
        y: -40,
        velocidad: Math.random() * 1.5 + 1.5,
        tamaño: 20
    });
}

function dibujarEnemigos(delta) {
    for (let i = enemigos.length - 1; i >= 0; i--) {
        const e = enemigos[i];
        e.y += e.velocidad * delta;

        ctx.save();
        ctx.shadowBlur = 18;
        ctx.shadowColor = "#ff235a";
        ctx.fillStyle = "#ff315e";

        ctx.beginPath();
        ctx.moveTo(e.x, e.y + 22);
        ctx.lineTo(e.x - 23, e.y - 15);
        ctx.lineTo(e.x - 8, e.y - 10);
        ctx.lineTo(e.x, e.y - 25);
        ctx.lineTo(e.x + 8, e.y - 10);
        ctx.lineTo(e.x + 23, e.y - 15);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = "#ffd5df";
        ctx.fillRect(e.x - 3, e.y - 5, 6, 12);
        ctx.restore();

        if (e.y > alto + 30) {
            enemigos.splice(i, 1);
            perderVida();
            if (!jugando) return;
        }
    }
}

function detectarColisiones() {
    for (let bi = balas.length - 1; bi >= 0; bi--) {
        const b = balas[bi];
        let balaUsada = false;

        for (let ei = enemigos.length - 1; ei >= 0; ei--) {
            const e = enemigos[ei];
            const distancia = Math.hypot(b.x - e.x, b.y - e.y);

            if (distancia < 27) {
                crearExplosion(e.x, e.y);
                enemigos.splice(ei, 1);
                balaUsada = true;
                puntos += 10;
                document.getElementById("puntos").textContent = puntos;
                break;
            }
        }

        if (balaUsada) balas.splice(bi, 1);
    }
}

function crearExplosion(x, y) {
    for (let i = 0; i < 12; i++) {
        explosiones.push({
            x, y,
            dx: (Math.random() - 0.5) * 7,
            dy: (Math.random() - 0.5) * 7,
            vida: 25
        });
    }
}

function dibujarExplosiones(delta) {
    for (let i = explosiones.length - 1; i >= 0; i--) {
        const p = explosiones[i];
        p.x += p.dx * delta;
        p.y += p.dy * delta;
        p.vida -= delta;

        ctx.globalAlpha = Math.max(0, p.vida / 25);
        ctx.fillStyle = "#ffb52e";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();

        if (p.vida <= 0) explosiones.splice(i, 1);
    }
    ctx.globalAlpha = 1;
}

function perderVida() {
    vidas--;
    document.getElementById("vidas").textContent =
        "❤️".repeat(Math.max(vidas, 0));

    if (vidas <= 0) terminarJuego();
}

function moverNave(delta) {
    if (!nave) return;

    if (teclas.ArrowLeft || teclas.a || movimiento === -1) {
        nave.x -= nave.velocidad * delta;
    }
    if (teclas.ArrowRight || teclas.d || movimiento === 1) {
        nave.x += nave.velocidad * delta;
    }

    // La nave sigue la posición horizontal del dedo o del ratón.
    if (objetivoX !== null) {
        const diferencia = objetivoX - nave.x;
        const paso = nave.velocidad * 1.8 * delta;

        if (Math.abs(diferencia) <= paso) {
            nave.x = objetivoX;
        } else {
            nave.x += Math.sign(diferencia) * paso;
        }
    }

    nave.x = Math.max(25, Math.min(ancho - 25, nave.x));

    // Mantener ESPACIO o el botón de fuego dispara continuamente.
    if (teclas.Space || disparoTactil) disparar();
}

function animar(tiempo = 0) {
    if (!jugando) {
        frameSolicitado = false;
        return;
    }

    const delta = Math.min((tiempo - ultimoTiempo) / 16.67 || 1, 2);
    ultimoTiempo = tiempo;

    ctx.clearRect(0, 0, ancho, alto);
    dibujarEstrellas(delta);
    moverNave(delta);

    if (tiempo - ultimoEnemigo > 2000) {
        crearEnemigo();
        ultimoEnemigo = tiempo;
    }

    dibujarBalas(delta);
    dibujarEnemigos(delta);
    if (!jugando) return;

    detectarColisiones();
    dibujarExplosiones(delta);
    dibujarNave();

    requestAnimationFrame(animar);
}

function comenzarJuego() {
    puntos = 0;
    vidas = 3;
    balas = [];
    enemigos = [];
    explosiones = [];
    teclas = {};
    movimiento = 0;
    disparoTactil = false;
    objetivoX = null;

    document.getElementById("puntos").textContent = 0;
    document.getElementById("vidas").textContent = "❤️❤️❤️";

    crearNave();
    crearEstrellas();

    jugando = true;
    document.getElementById("pantalla").style.display = "none";

    ultimoTiempo = performance.now();
    ultimoEnemigo = ultimoTiempo;
    ultimoDisparo = 0;

    if (!frameSolicitado) {
        frameSolicitado = true;
        requestAnimationFrame(animar);
    }
}

function terminarJuego() {
    jugando = false;
    disparoTactil = false;
    movimiento = 0;
    objetivoX = null;
    teclas = {};

    if (puntos > record) {
        record = puntos;
        localStorage.setItem("foodgoRecord", record);
        document.getElementById("record").textContent = record;
    }

    document.querySelector("#tarjeta h1").textContent = "GAME OVER";
    document.querySelector("#tarjeta h2").textContent = "PUNTUACIÓN: " + puntos;
    document.querySelector("#tarjeta p").innerHTML =
        "¡La galaxia necesita un nuevo héroe!<br>Tu récord es: " + record;

    document.getElementById("iniciar").textContent = "VOLVER A JUGAR";
    document.getElementById("pantalla").style.display = "flex";
}
 
// CONTROLES DE TECLADO PARA PC
window.addEventListener("keydown", e => {
    const tecla = e.key.toLowerCase();

    if (
        ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key) ||
        e.code === "Space"
    ) {
        e.preventDefault();
    }

    teclas[e.code] = true;
    teclas[tecla] = true;

    // El teclado toma el control y deja de seguir al ratón.
    if (["a", "d", "arrowleft", "arrowright"].includes(tecla)) {
        objetivoX = null;
    }
});

window.addEventListener("keyup", e => {
    teclas[e.code] = false;
    teclas[e.key.toLowerCase()] = false;
});

// MOVER LA NAVE CON EL RATÓN O EL DEDO
function moverConPuntero(e) {
    if (!jugando || !nave) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;

    objetivoX = Math.max(25, Math.min(ancho - 25, x));
}

canvas.addEventListener("pointerdown", e => {
    if (e.pointerType === "touch") e.preventDefault();
    moverConPuntero(e);
});

canvas.addEventListener("pointermove", e => {
    if (e.pointerType === "touch" && e.buttons === 0) return;
    if (e.pointerType === "mouse" && e.buttons === 0) return;

    moverConPuntero(e);
});

canvas.addEventListener("pointerup", e => {
    if (e.pointerType === "touch" || e.pointerType === "mouse") {
        objetivoX = null;
    }
});

canvas.addEventListener("pointercancel", () => {
    objetivoX = null;
});

// BOTONES TÁCTILES PARA MOVERSE
function controlMovimiento(id, direccion) {
    const boton = document.getElementById(id);

    boton.addEventListener("pointerdown", e => {
        e.preventDefault();
        movimiento = direccion;
        boton.setPointerCapture(e.pointerId);
    });

    const detener = () => {
        if (movimiento === direccion) movimiento = 0;
    };

    boton.addEventListener("pointerup", detener);
    boton.addEventListener("pointercancel", detener);
    boton.addEventListener("lostpointercapture", detener);
}

controlMovimiento("izquierda", -1);
controlMovimiento("derecha", 1);

// DISPARO CONTINUO EN MÓVIL
const botonDisparo = document.getElementById("disparar");

botonDisparo.addEventListener("pointerdown", e => {
    e.preventDefault();
    disparoTactil = true;
    botonDisparo.setPointerCapture(e.pointerId);
});

function detenerDisparo() {
    disparoTactil = false;
}

botonDisparo.addEventListener("pointerup", detenerDisparo);
botonDisparo.addEventListener("pointercancel", detenerDisparo);
botonDisparo.addEventListener("lostpointercapture", detenerDisparo);

// INICIAR JUEGO
document.getElementById("iniciar")
    .addEventListener("click", comenzarJuego);

// EVITAR COPIAR Y ABRIR MENÚ DEL RATÓN
document.addEventListener("contextmenu", e => e.preventDefault());
document.addEventListener("selectstart", e => e.preventDefault());

ajustar();
