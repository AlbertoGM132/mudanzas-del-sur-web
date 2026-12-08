"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { api, wa } from "@/lib/site";
import { comprimir, uid } from "@/components/calc/datos";
import { atribucion, ev } from "@/lib/analitica";
import { ICamera, ISend, IWhatsApp } from "./Icons";
import { conversion } from "@/lib/googleAds";

const MAX_FOTOS = 6;

const SERV = [
  { k: "mudanza", t: "Mudanza completa" }, { k: "porte", t: "Porte" },
  { k: "montaje", t: "Desmontaje y montaje" }, { k: "embalaje", t: "Embalaje" },
];

export default function ContactForm() {
  const t0 = useRef(Date.now());
  const [f, setF] = useState({ nombre: "", telefono: "", email: "", ruta: "", mensaje: "", web: "" });
  const [serv, setServ] = useState<string[]>([]);
  const [ok, setOk] = useState(false);
  const [acepto, setAcepto] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [fotos, setFotos] = useState<{ id: string; full: string }[]>([]);
  const [fotoMsg, setFotoMsg] = useState("");
  const empezado = useRef(false);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function anadirFotos(files: FileList | null) {
    if (!files) return;
    const libres = MAX_FOTOS - fotos.length;
    const lista = Array.from(files).filter((x) => x.type.startsWith("image/")).slice(0, Math.max(0, libres));
    setFotoMsg(files.length > libres ? `Máximo ${MAX_FOTOS} fotos: hemos cogido las primeras.` : "");
    const nuevas: { id: string; full: string }[] = [];
    for (const x of lista) {
      try { nuevas.push({ id: uid(), full: await comprimir(x, 1600) }); }
      catch { setFotoMsg("Alguna foto no se ha podido abrir (prueba con JPG o PNG)."); }
    }
    if (nuevas.length) ev("contacto_fotos", { n: fotos.length + nuevas.length });
    setFotos((y) => [...y, ...nuevas]);
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (f.nombre.trim().length < 2) { setErr("Pon tu nombre para saber a quién contestar."); return; }
    if (f.telefono.replace(/\D/g, "").length < 9) { setErr("Revisa el teléfono: tiene que tener al menos 9 números."); return; }
    if (f.mensaje.trim().length < 3 && f.ruta.trim().length < 3 && !serv.length) {
      setErr("Cuéntanos un poco qué necesitas: de dónde a dónde, qué hay que llevar o qué servicio buscas."); return;
    }
    if (!acepto) { setErr("Marca la casilla de privacidad para poder contestarte."); return; }
    setBusy(true); setErr("");
    const r = await api("contacto", { ...f, servicios: serv, fotos: fotos.map((x) => x.full), t: Date.now() - t0.current, atribucion: atribucion() });
    setBusy(false);
    if (r.ok) { setOk(true); ev("lead", { tipo: "contacto" }); conversion("solicitud"); } else setErr(r.error || "No se ha podido enviar.");
  }

  if (ok) return (
    <div className="card form-ok" role="status">
      <svg className="tick" viewBox="0 0 52 52" fill="none" strokeWidth="2.5" strokeLinecap="round"><circle cx="26" cy="26" r="24" /><path d="M15 27l7 7 15-15" /></svg>
      <h3 className="h3">¡Recibido, {f.nombre.split(" ")[0] || "gracias"}!</h3>
      {fotos.length ? (
        <p className="muted">Tenemos tus {fotos.length} {fotos.length === 1 ? "foto" : "fotos"}. Te escribimos por WhatsApp en cuanto lo veamos.</p>
      ) : (
        <>
          <p className="muted">Te escribimos por WhatsApp en cuanto lo veamos. <b>Si nos mandas ahora 2 o 3 fotos</b> de lo que hay que llevar, te damos el precio mucho antes.</p>
          <a className="btn btn-wa" href={wa(`Hola, soy ${f.nombre.trim()}. Acabo de pedir presupuesto en la web; os mando unas fotos de lo que hay que llevar.`)}
            target="_blank" rel="noopener noreferrer" onClick={() => ev("contacto_fotos_whatsapp")}><IWhatsApp />Mandar fotos por WhatsApp</a>
        </>
      )}
    </div>
  );

  return (
    <form className="card form-grid" onSubmit={enviar} noValidate
      onFocus={() => { if (!empezado.current) { empezado.current = true; ev("form_inicio"); } }}>
      <div>
        <h3 className="h3">Cuéntanos tu mudanza</h3>
        <p className="muted small" style={{ marginTop: 6 }}>Te contestamos por WhatsApp. Gratis y sin compromiso.</p>
      </div>
      <div className="form-grid two">
        <div className="field"><label htmlFor="c-nombre">Nombre</label><input id="c-nombre" name="nombre" className="input" required value={f.nombre} onChange={set("nombre")} autoComplete="name" /></div>
        <div className="field"><label htmlFor="c-tel">Teléfono / WhatsApp</label><input id="c-tel" name="telefono" type="tel" className="input" required inputMode="tel" value={f.telefono} onChange={set("telefono")} autoComplete="tel" placeholder="Ej.: 612 345 678…" /></div>
      </div>
      <div className="form-grid two">
        <div className="field"><label htmlFor="c-email">Email <span className="muted">(opcional)</span></label><input id="c-email" name="email" className="input" type="email" value={f.email} onChange={set("email")} autoComplete="email" spellCheck={false} placeholder="tu@email.com…" /></div>
        <div className="field"><label htmlFor="c-ruta">De dónde a dónde</label><input id="c-ruta" name="ruta" className="input" autoComplete="off" value={f.ruta} onChange={set("ruta")} placeholder="Ej.: Huelva → Aljaraque…" /></div>
      </div>
      <div className="field">
        <span className="lbl">¿Qué necesitas?</span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {SERV.map((s) => {
            const on = serv.includes(s.k);
            return (
              <button type="button" key={s.k} className={`chip${on ? " chip-accent" : ""}`} aria-pressed={on}
                onClick={() => setServ(on ? serv.filter((x) => x !== s.k) : [...serv, s.k])}>{on ? "✓ " : ""}{s.t}</button>
            );
          })}
        </div>
      </div>
      <div className="field"><label htmlFor="c-msg">Mensaje</label><textarea id="c-msg" name="mensaje" className="textarea" value={f.mensaje} onChange={set("mensaje")} placeholder="Piso, ascensor, muebles grandes, fecha que te viene bien…" /></div>
      <div className="field">
        <span className="lbl">Fotos de lo que hay que llevar <span className="muted">(opcional, pero te damos precio antes)</span></span>
        <label className={`drop${fotos.length ? " con" : ""}`} style={{ marginTop: 0 }}>
          <input type="file" accept="image/*" multiple onChange={(e) => { anadirFotos(e.target.files); e.target.value = ""; }} />
          <span className="drop-ico"><ICamera /></span>
          <b>{fotos.length ? "Añadir más fotos" : "Subir o hacer fotos"}</b>
          <small>{fotos.length ? `${fotos.length}/${MAX_FOTOS} fotos` : "Una por habitación basta, con el móvil"}</small>
        </label>
        {fotos.length > 0 && (
          <div className="thumbs">
            {fotos.map((x) => (
              <div key={x.id} className="thumb">
                <img src={x.full} alt="Foto subida" width={160} height={160} />
                <button type="button" aria-label="Quitar foto" onClick={() => setFotos((y) => y.filter((z) => z.id !== x.id))}>×</button>
              </div>
            ))}
          </div>
        )}
        {fotoMsg && <p className="aviso" role="status">{fotoMsg}</p>}
      </div>
      <input className="hp" tabIndex={-1} autoComplete="off" data-lpignore="true" data-1p-ignore="" data-form-type="other" aria-hidden="true" value={f.web} onChange={set("web")} name="hp_no_rellenar" />
      <label className="check"><input type="checkbox" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} />
        <span>Acepto que Mudanzas del Sur use estos datos y fotos para contestarme y preparar mi presupuesto (<Link href="/privacidad/">privacidad</Link>).</span></label>
      {err && <p className="form-error" role="alert">{err}</p>}
      <button className="btn btn-accent" disabled={busy}>{busy ? "Enviando…" : <>Enviar <ISend /></>}</button>
    </form>
  );
}
