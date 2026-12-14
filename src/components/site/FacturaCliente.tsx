"use client";

import { useEffect, useState } from "react";
import { API_FACTURA, TEL, wa } from "@/lib/site";
import s from "./Aceptar.module.css";
import f from "./FacturaCliente.module.css";

type Fiscal = { nombre?: string; nif?: string; direccion?: string; cp?: string; localidad?: string; provincia?: string };
type Factura = {
  tipo: "completa" | "anticipo" | "rectificativa"; numero: string; fechaExpedicion: string; fechaOperacion?: string;
  emisor: Fiscal; cliente: Fiscal; lineas: { concepto: string; cantidad: number; precio: number; ivaPct: number }[];
  anticipos?: { numero: string; base: number; iva: number }[]; rectifica?: { numero: string; fecha: string; motivo: string };
  base: number; iva: number; total: number; notas?: string; formaPago?: string; cobrado?: number; pendiente: number;
};

const TITULO = { completa: "Factura", anticipo: "Factura de anticipo", rectificativa: "Factura rectificativa" };
const euros = (n?: number) => n == null ? "—" : new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(n);
const fecha = (iso?: string) => iso ? new Date(iso.length === 10 ? iso + "T12:00:00" : iso).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" }) : "";
const dir = (d: Fiscal) => [d.direccion, [d.cp, d.localidad].filter(Boolean).join(" "), d.provincia].filter(Boolean).join(", ");

// Al imprimir o guardar en PDF solo sale la factura
const IMPRESION = "@media print { .site-header, .site-footer, .aviso-cookies, .no-imprimir { display: none !important; } body { background: #fff !important; } }";

export default function FacturaCliente() {
  const [factura, setFactura] = useState<Factura | null>(null);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("t") || "";
    if (!t) { setError("Falta el código de la factura en el enlace. Ábrelo desde el mensaje que te enviamos."); setCargando(false); return; }
    fetch(`${API_FACTURA}/ver`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: t }) })
      .then(async (r) => { const d = await r.json().catch(() => ({})); if (r.ok && d.ok !== false) setFactura(d.factura); else setError(d.error || "No se ha podido abrir la factura."); })
      .catch(() => setError(`Sin conexión. Inténtalo de nuevo o escríbenos por WhatsApp al ${TEL}.`))
      .finally(() => setCargando(false));
  }, []);

  if (cargando) return <section className={s.pagina}><div className={s.tarjeta}><p className={s.tenue}>Cargando tu factura…</p></div></section>;
  if (error || !factura) {
    return (
      <section className={s.pagina}>
        <div className={s.tarjeta}>
          <h1 className={s.titulo}>Vaya…</h1>
          <p>{error}</p>
          <a className="btn btn-wa" href={wa("Hola, no puedo abrir el enlace de mi factura.")} target="_blank" rel="noopener noreferrer">Escríbenos por WhatsApp</a>
        </div>
      </section>
    );
  }
  const x = factura;
  const tipos = [...new Set(x.lineas.map((l) => l.ivaPct))];

  return (
    <section className={`${s.pagina} ${f.pagina}`}>
      <style>{IMPRESION}</style>
      <div className={`${f.acciones} no-imprimir`}>
        <button type="button" className="btn btn-accent" onClick={() => window.print()}>Descargar PDF</button>
        <span className={s.tenue}>En el móvil, elige «Guardar como PDF» al imprimir.</span>
      </div>
      <article className={`${s.tarjeta} ${f.hoja}`}>
        <header className={f.cabecera}>
          <img src="/assets/img/logo.webp" alt="Mudanzas del Sur" className={f.logo} />
          <div className={f.numero}>
            <div className={f.tipo}>{TITULO[x.tipo]}</div>
            <div><b>{x.numero}</b></div>
            <div>Fecha: {fecha(x.fechaExpedicion)}</div>
            {x.fechaOperacion && x.fechaOperacion !== x.fechaExpedicion && <div>Fecha del servicio: {fecha(x.fechaOperacion)}</div>}
          </div>
        </header>
        <div className={f.partes}>
          <div><h2>Emisor</h2><b>{x.emisor.nombre}</b>{x.emisor.nif && <div>NIF {x.emisor.nif}</div>}<div>{dir(x.emisor)}</div></div>
          <div><h2>Cliente</h2><b>{x.cliente.nombre}</b>{x.cliente.nif && <div>NIF/DNI {x.cliente.nif}</div>}<div>{dir(x.cliente)}</div></div>
        </div>
        {x.rectifica && <p className={s.nota}>Rectifica la factura {x.rectifica.numero} del {fecha(x.rectifica.fecha)}. Motivo: {x.rectifica.motivo}</p>}
        <div className={f.tablaCaja}>
          <table className={f.tabla}>
            <thead><tr><th>Concepto</th><th>Cant.</th><th>Precio</th><th>IVA</th><th>Importe</th></tr></thead>
            <tbody>
              {x.lineas.map((l, i) => <tr key={i}><td>{l.concepto}</td><td>{l.cantidad}</td><td>{euros(l.precio)}</td><td>{l.ivaPct} %</td><td>{euros(l.cantidad * l.precio)}</td></tr>)}
              {(x.anticipos ?? []).map((a) => <tr key={a.numero}><td>A descontar: anticipo facturado en {a.numero}</td><td>1</td><td>{euros(-a.base)}</td><td></td><td>{euros(-a.base)}</td></tr>)}
            </tbody>
          </table>
        </div>
        <div className={s.totales}>
          <div><span>Base imponible</span><span>{euros(x.base)}</span></div>
          <div><span>IVA {tipos.length === 1 ? `${tipos[0]} %` : ""}</span><span>{euros(x.iva)}</span></div>
          <div className={s.total}><span>Total</span><span>{euros(x.total)}</span></div>
          {x.total > 0 && (x.pendiente <= 0.005 ? <div className={f.pagada}><span>Pagada</span><span>✓</span></div>
            : (x.cobrado ?? 0) > 0 ? <><div><span>Pagado</span><span>{euros(x.cobrado)}</span></div><div><b>Pendiente</b><b>{euros(x.pendiente)}</b></div></> : null)}
        </div>
        {x.notas && <p className={s.tenue}>{x.notas}</p>}
        {x.formaPago && <p className={s.tenue}>Forma de pago: {x.formaPago}</p>}
        <footer className={f.pie}>Mudanzas del Sur · {TEL} · mudanzasdelsur.es</footer>
      </article>
    </section>
  );
}
