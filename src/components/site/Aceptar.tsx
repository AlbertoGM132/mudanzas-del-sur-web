"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { API_PRESUPUESTO, TEL, wa } from "@/lib/site";
import s from "./Aceptar.module.css";

type Presupuesto = {
  numero: string; version?: number; estado: string; cliente: { nombre: string }; servicio?: string;
  origen?: string; destino?: string; fechaDeseada?: string; incluidos?: string[]; noIncluidos?: string[];
  precio: number; ivaPct: number; iva: number; total: number; senalPct?: number; senal?: number;
  validoHasta?: string; notasCliente?: string; condiciones?: string;
  pago?: { bizum?: string; iban?: string; titular?: string };
  aceptacion?: { nombre?: string; aceptadoEn?: string };
};

const euros = (n?: number) =>
  n == null ? "—" : new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
const fecha = (iso?: string) =>
  iso ? new Date(iso.length === 10 ? iso + "T12:00:00" : iso).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" }) : "";

const LETRAS = "TRWAGMYFPDXBNJZSQVHLCKE";
function dniValido(v: string) {
  const d = v.toUpperCase().replace(/[\s-]/g, "");
  let m = d.match(/^(\d{8})([A-Z])$/);
  if (m) return LETRAS[Number(m[1]) % 23] === m[2];
  m = d.match(/^([XYZ])(\d{7})([A-Z])$/);
  if (m) return LETRAS[Number("XYZ".indexOf(m[1]) + m[2]) % 23] === m[3];
  return /^[ABCDEFGHJNPQRSUVW]\d{7}[0-9A-J]$/.test(d);
}

async function llamar(accion: string, body: object) {
  try {
    const r = await fetch(`${API_PRESUPUESTO}/${accion}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await r.json().catch(() => ({}));
    return { ok: r.ok && data.ok !== false, ...data };
  } catch {
    return { ok: false, error: `Sin conexión. Inténtalo de nuevo o escríbenos por WhatsApp al ${TEL}.` };
  }
}

/** Recuadro para firmar con el dedo o el ratón. */
function Firma({ onCambio }: { onCambio: (png: string | null) => void }) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const pintando = useRef(false);
  const trazos = useRef(0);

  const preparar = useCallback(() => {
    const c = lienzo.current;
    if (!c) return;
    const r = c.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.round(r.width * dpr);
    c.height = Math.round(r.height * dpr);
    const ctx = c.getContext("2d")!;
    ctx.scale(dpr, dpr);
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#141a33";
    trazos.current = 0;
    onCambio(null);
  }, [onCambio]);

  useEffect(() => { preparar(); }, [preparar]);

  const punto = (e: React.PointerEvent) => {
    const r = lienzo.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };

  return (
    <div className={s.firmaCaja}>
      <canvas
        ref={lienzo}
        className={s.firma}
        aria-label="Recuadro para firmar"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pintando.current = true;
          const ctx = lienzo.current!.getContext("2d")!;
          const [x, y] = punto(e);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 0.1, y + 0.1);
          ctx.stroke();
        }}
        onPointerMove={(e) => {
          if (!pintando.current) return;
          const ctx = lienzo.current!.getContext("2d")!;
          const [x, y] = punto(e);
          ctx.lineTo(x, y);
          ctx.stroke();
          trazos.current++;
        }}
        onPointerUp={() => {
          pintando.current = false;
          if (trazos.current > 8) onCambio(lienzo.current!.toDataURL("image/png"));
        }}
      />
      <div className={s.firmaPie}>
        <span>Firma aquí con el dedo o el ratón</span>
        <button type="button" className={s.enlace} onClick={preparar}>Borrar</button>
      </div>
    </div>
  );
}

export default function Aceptar() {
  const [token, setToken] = useState("");
  const [p, setP] = useState<Presupuesto | null>(null);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(true);
  const [nombre, setNombre] = useState("");
  const [documento, setDocumento] = useState("");
  const [acepto, setAcepto] = useState(false);
  const [firma, setFirma] = useState<string | null>(null);
  const [aviso, setAviso] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [rechazar, setRechazar] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [verCondiciones, setVerCondiciones] = useState(false);

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("t") || "";
    setToken(t);
    if (!t) { setError("Falta el código del presupuesto en el enlace. Ábrelo desde el mensaje que te enviamos."); setCargando(false); return; }
    llamar("ver", { token: t }).then((r) => {
      if (r.ok) { setP(r.presupuesto); setNombre(r.presupuesto?.cliente?.nombre || ""); }
      else setError(r.error || "No se ha podido abrir el presupuesto.");
      setCargando(false);
    });
  }, []);

  const quedanErrores = () => {
    if (nombre.trim().length < 3) return "Escribe tu nombre y apellidos.";
    if (!dniValido(documento)) return "Revisa el DNI o NIE: la letra no cuadra.";
    if (!firma) return "Firma en el recuadro.";
    if (!acepto) return "Marca la casilla para aceptar las condiciones.";
    return "";
  };

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    const fallo = quedanErrores();
    if (fallo) { setAviso(fallo); return; }
    setEnviando(true); setAviso("");
    const r = await llamar("aceptar", { token, nombre: nombre.trim(), documento, acepto, firma });
    setEnviando(false);
    if (r.ok) { setP(r.presupuesto); window.scrollTo({ top: 0, behavior: "smooth" }); }
    else setAviso(r.error || "No se ha podido enviar.");
  }

  async function enviarRechazo() {
    setEnviando(true);
    const r = await llamar("rechazar", { token, motivo });
    setEnviando(false);
    if (r.ok && p) setP({ ...p, estado: "rechazado" });
    else setAviso(r.error || "No se ha podido enviar.");
  }

  if (cargando) return <section className={s.pagina}><div className={s.tarjeta}><p className={s.tenue}>Cargando tu presupuesto…</p></div></section>;
  if (error || !p) {
    return (
      <section className={s.pagina}>
        <div className={s.tarjeta}>
          <h1 className={s.titulo}>Vaya…</h1>
          <p>{error}</p>
          <a className="btn btn-wa" href={wa("Hola, no puedo abrir el enlace de mi presupuesto.")} target="_blank" rel="noopener noreferrer">Escríbenos por WhatsApp</a>
        </div>
      </section>
    );
  }

  const abierto = p.estado === "enviado" || p.estado === "visto";
  const nombrePila = p.cliente.nombre.split(" ")[0];

  return (
    <section className={s.pagina}>
      {p.estado === "aceptado" && (
        <div className={`${s.tarjeta} ${s.exito}`}>
          <h1 className={s.titulo}>¡Hecho, {nombrePila}! 🎉</h1>
          <p>Tu presupuesto está aceptado{p.aceptacion?.aceptadoEn ? ` desde el ${fecha(p.aceptacion.aceptadoEn)}` : ""}. Te escribimos enseguida para cerrar los detalles.</p>
          {(p.senal ?? 0) > 0 && (
            <div className={s.pago}>
              <b>Para reservar la fecha, envía la señal de {euros(p.senal)}:</b>
              {p.pago?.bizum && <div>Por Bizum al <b>{p.pago.bizum}</b></div>}
              {p.pago?.iban && <div>Por transferencia a <b>{p.pago.iban}</b>{p.pago.titular ? ` (${p.pago.titular})` : ""}</div>}
              {!p.pago?.bizum && !p.pago?.iban && <div>Te pasamos cómo hacerlo por WhatsApp.</div>}
              <div className={s.tenue}>Pon como concepto: {p.numero}. El resto se paga el día de la mudanza.</div>
            </div>
          )}
        </div>
      )}
      {p.estado === "rechazado" && (
        <div className={s.tarjeta}>
          <h1 className={s.titulo}>Gracias por avisarnos</h1>
          <p>Hemos recibido tu respuesta. Si cambias de idea o quieres ajustar algo, escríbenos y lo vemos.</p>
          <a className="btn btn-wa" href={wa(`Hola, sobre el presupuesto ${p.numero}…`)} target="_blank" rel="noopener noreferrer">WhatsApp {TEL}</a>
        </div>
      )}
      {p.estado === "caducado" && (
        <div className={s.tarjeta}>
          <h1 className={s.titulo}>Este presupuesto ha caducado</h1>
          <p>Era válido hasta el {fecha(p.validoHasta)}. Escríbenos y te lo actualizamos en un momento.</p>
          <a className="btn btn-wa" href={wa(`Hola, mi presupuesto ${p.numero} ha caducado. ¿Me lo actualizáis?`)} target="_blank" rel="noopener noreferrer">WhatsApp {TEL}</a>
        </div>
      )}

      <article className={s.tarjeta}>
        <header className={s.cabecera}>
          <div>
            <div className={s.tenue}>Presupuesto {p.numero}{p.version && p.version > 1 ? ` · versión ${p.version}` : ""}</div>
            <h1 className={s.titulo}>{abierto ? `Hola, ${nombrePila}` : p.cliente.nombre}</h1>
            {abierto && <p className={s.tenue}>Aquí tienes tu presupuesto. Si te encaja, acéptalo abajo y te reservamos la fecha.</p>}
          </div>
        </header>

        <dl className={s.datos}>
          {p.servicio && <><dt>Servicio</dt><dd>{p.servicio}</dd></>}
          {p.origen && <><dt>Desde</dt><dd>{p.origen}</dd></>}
          {p.destino && <><dt>Hasta</dt><dd>{p.destino}</dd></>}
          {p.fechaDeseada && <><dt>Fecha</dt><dd>{fecha(p.fechaDeseada)}</dd></>}
        </dl>

        <div className={s.columnas}>
          <div>
            <h2 className={s.subtitulo}>Incluye</h2>
            <ul className={s.lista}>{(p.incluidos || []).map((i) => <li key={i}><span className={s.si}>✓</span>{i}</li>)}</ul>
          </div>
          {(p.noIncluidos || []).length > 0 && (
            <div>
              <h2 className={s.subtitulo}>No incluye</h2>
              <ul className={s.lista}>{(p.noIncluidos || []).map((i) => <li key={i}><span className={s.no}>–</span>{i}</li>)}</ul>
            </div>
          )}
        </div>

        {p.notasCliente && <p className={s.nota}>{p.notasCliente}</p>}

        <div className={s.totales}>
          <div><span>Precio cerrado</span><span>{euros(p.precio)}</span></div>
          <div><span>IVA {p.ivaPct} %</span><span>{euros(p.iva)}</span></div>
          <div className={s.total}><span>Total</span><span>{euros(p.total)}</span></div>
          {(p.senal ?? 0) > 0 && <div><span>Señal para reservar ({p.senalPct} %)</span><span>{euros(p.senal)}</span></div>}
        </div>
        {p.validoHasta && abierto && <p className={s.tenue}>Válido hasta el {fecha(p.validoHasta)}.</p>}

        {p.condiciones && (
          <div>
            <button type="button" className={s.enlace} onClick={() => setVerCondiciones((v) => !v)}>{verCondiciones ? "Ocultar" : "Leer"} las condiciones</button>
            {verCondiciones && <div className={s.condiciones}>{p.condiciones}</div>}
          </div>
        )}
      </article>

      {abierto && !rechazar && (
        <form className={s.tarjeta} onSubmit={enviar} noValidate>
          <h2 className={s.titulo2}>Aceptar el presupuesto</h2>
          <div className={s.dos}>
            <label className={s.campo}>
              <span>Nombre y apellidos</span>
              <input value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" />
            </label>
            <label className={s.campo}>
              <span>DNI o NIE</span>
              <input value={documento} onChange={(e) => setDocumento(e.target.value.toUpperCase())} autoComplete="off" placeholder="12345678Z" />
              <small>Lo necesitamos para la factura.</small>
            </label>
          </div>
          <Firma onCambio={setFirma} />
          <label className={s.casilla}>
            <input type="checkbox" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} />
            <span>He leído y acepto el presupuesto y sus condiciones, y que Mudanzas del Sur use mis datos para gestionar la mudanza y su factura (<a href="/privacidad/" target="_blank">privacidad</a>).</span>
          </label>
          {aviso && <p className={s.error} role="alert">{aviso}</p>}
          <button className="btn btn-accent" disabled={enviando} style={{ width: "100%", justifyContent: "center" }}>
            {enviando ? "Enviando…" : `Acepto el presupuesto de ${euros(p.total)}`}
          </button>
          <div className={s.otras}>
            <a href={wa(`Hola, tengo una duda sobre el presupuesto ${p.numero}.`)} target="_blank" rel="noopener noreferrer">Tengo una duda</a>
            <button type="button" className={s.enlace} onClick={() => setRechazar(true)}>No me interesa</button>
          </div>
        </form>
      )}

      {abierto && rechazar && (
        <div className={s.tarjeta}>
          <h2 className={s.titulo2}>¿Nos dices por qué?</h2>
          <p className={s.tenue}>Es opcional, pero nos ayuda a mejorar.</p>
          <textarea className={s.texto} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Por ejemplo: he encontrado otro precio, ya no me mudo…" />
          {aviso && <p className={s.error} role="alert">{aviso}</p>}
          <div className={s.otras}>
            <button type="button" className={s.enlace} onClick={() => setRechazar(false)}>Volver</button>
            <button type="button" className="btn" onClick={enviarRechazo} disabled={enviando}>Enviar respuesta</button>
          </div>
        </div>
      )}
    </section>
  );
}
