'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';

type Property = {
  id: number;
  titulo: string;
  operacion: 'venta' | 'alquiler';
  tipo: string | null;
  precio: number;
  moneda: string | null;
  direccion: string;
  ambientes: number | null;
  banos: number | null;
  metros: number | null;
  descripcion: string | null;
  fotos: string[] | null;
  publicada: boolean;
};

const ADMINS = ['aluminequiroga2008@gmail.com', 'trami0707@gmail.com'];
const emptyForm = { titulo: '', operacion: 'venta' as 'venta' | 'alquiler', tipo: 'Casa', precio: '', moneda: 'USD', direccion: '', ambientes: '', banos: '', metros: '', descripcion: '' };

export default function Home() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginOpen, setLoginOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [operation, setOperation] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [photo, setPhoto] = useState<File | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const isAdmin = !!userEmail && ADMINS.includes(userEmail.toLowerCase());

  async function loadProperties() {
    if (!supabase) { setLoading(false); return; }
    const { data, error } = await supabase.from('propiedades').select('*').eq('publicada', true).order('created_at', { ascending: false });
    if (error) setNotice('No se pudieron cargar las propiedades: ' + error.message);
    else setProperties((data || []) as Property[]);
    setLoading(false);
  }

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => setUserEmail(data.session?.user.email || null));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setUserEmail(session?.user.email || null));
    loadProperties();
    return () => listener.subscription.unsubscribe();
  }, []);

  const visible = useMemo(() => properties.filter(p => {
    const term = search.toLowerCase();
    const matches = !term || `${p.titulo} ${p.direccion} ${p.descripcion || ''}`.toLowerCase().includes(term);
    return matches && (!operation || p.operacion === operation);
  }), [properties, search, operation]);

  async function signIn(e: FormEvent) {
    e.preventDefault(); setNotice('');
    if (!supabase) return setNotice('Falta configurar la conexión con Supabase.');
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setNotice('No se pudo iniciar sesión: ' + error.message);
    else if (!ADMINS.includes((data.user.email || '').toLowerCase())) { await supabase.auth.signOut(); setNotice('Este correo no tiene permiso para administrar.'); }
    else { setUserEmail(data.user.email || null); setLoginOpen(false); setPassword(''); setNotice('Sesión iniciada.'); }
  }

  async function signOut() { if (supabase) await supabase.auth.signOut(); setUserEmail(null); setEditing(null); setForm(emptyForm); setNotice('Sesión cerrada.'); }

  async function saveProperty(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !isAdmin) return setNotice('Iniciá sesión con una cuenta administradora.');
    setSaving(true); setNotice('');
    try {
      let photos: string[] = [];
      if (photo) {
        const ext = photo.name.split('.').pop() || 'jpg';
        const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
        const { error: uploadError } = await supabase.storage.from('propiedades').upload(path, photo, { upsert: false, contentType: photo.type });
        if (uploadError) throw uploadError;
        const { data } = supabase.storage.from('propiedades').getPublicUrl(path);
        photos = [data.publicUrl];
      } else if (editing !== null) {
        photos = properties.find(p => p.id === editing)?.fotos || [];
      }
      const row = {
        titulo: form.titulo.trim(), operacion: form.operacion, tipo: form.tipo,
        precio: Number(form.precio || 0), moneda: form.moneda, direccion: form.direccion.trim(),
        ambientes: Number(form.ambientes || 0), banos: Number(form.banos || 0), metros: Number(form.metros || 0),
        descripcion: form.descripcion.trim(), fotos: photos, publicada: true,
      };
      const result = editing === null
        ? await supabase.from('propiedades').insert(row)
        : await supabase.from('propiedades').update(row).eq('id', editing);
      if (result.error) throw result.error;
      setForm(emptyForm); setPhoto(null); setEditing(null); await loadProperties(); setNotice('Propiedad guardada correctamente.');
    } catch (err) { setNotice('No se pudo guardar: ' + (err as Error).message); }
    finally { setSaving(false); }
  }

  function editProperty(p: Property) {
    setEditing(p.id);
    setForm({ titulo: p.titulo, operacion: p.operacion, tipo: p.tipo || 'Casa', precio: String(p.precio ?? ''), moneda: p.moneda || 'USD', direccion: p.direccion, ambientes: String(p.ambientes || ''), banos: String(p.banos || ''), metros: String(p.metros || ''), descripcion: p.descripcion || '' });
    setPhoto(null); document.getElementById('admin')?.scrollIntoView({ behavior: 'smooth' });
  }

  async function deleteProperty(id: number) {
    if (!supabase || !isAdmin || !window.confirm('¿Querés eliminar esta propiedad?')) return;
    const { error } = await supabase.from('propiedades').delete().eq('id', id);
    if (error) setNotice('No se pudo eliminar: ' + error.message);
    else { await loadProperties(); setNotice('Propiedad eliminada.'); }
  }

  return <>
    <header className="header"><a className="brand" href="#inicio">KT GESTIÓN <span>INMOBILIARIA</span></a><nav><a href="#inicio">Inicio</a><a href="#propiedades">Propiedades</a><a href="#nosotros">Nosotros</a><a href="#servicios">Servicios</a><a href="#contacto">Contacto</a></nav><button className="adminButton" onClick={() => { setLoginOpen(true); document.getElementById('admin')?.scrollIntoView({ behavior: 'smooth' }); }}>Administrar</button></header>
    <main>
      <section className="hero" id="inicio"><div className="heroShade"/><div className="heroText"><p className="eyebrow light">ADRIANA GÓMEZ · GESTORA INMOBILIARIA</p><h1>Tu próximo hogar,<br/>mi compromiso.</h1><p>Te acompaño en cada paso para comprar, vender o alquilar con tranquilidad y confianza.</p><div className="actions"><a className="button primary" href="#propiedades">Ver propiedades</a><a className="button outline" href="https://wa.me/5491161704927" target="_blank" rel="noreferrer">Contactar por WhatsApp</a></div></div></section>
      <section className="services" id="servicios"><div><b>⌂</b> COMPRA</div><div><b>↗</b> VENTA</div><div><b>♡</b> ALQUILER</div><div><b>✧</b> ASESORAMIENTO PERSONALIZADO</div></section>
      <section className="section" id="propiedades"><p className="eyebrow">ENCONTRÁ TU LUGAR</p><h2>Propiedades disponibles</h2><p className="intro">Explorá las oportunidades y consultame para recibir más información o coordinar una visita.</p><div className="filters"><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar por ubicación o propiedad"/><select value={operation} onChange={e => setOperation(e.target.value)}><option value="">Todas las operaciones</option><option value="venta">En venta</option><option value="alquiler">En alquiler</option></select></div>
        <div className="cards">{loading ? <p>Cargando propiedades…</p> : visible.length ? visible.map(p => <article className="property" key={p.id}><div className="photo">{p.fotos?.[0] ? <img src={p.fotos[0]} alt={p.titulo}/> : <span>KT Gestión Inmobiliaria</span>}</div><div className="propertyBody"><small>{p.operacion === 'venta' ? 'EN VENTA' : 'EN ALQUILER'} · {p.tipo}</small><h3>{p.titulo}</h3><strong className="price">{p.precio ? `${p.moneda === 'USD' ? 'USD' : '$'} ${Number(p.precio).toLocaleString('es-AR')}` : 'Consultar precio'}</strong><p className="muted">📍 {p.direccion}</p><p className="muted">{p.ambientes ? `${p.ambientes} ambientes · ` : ''}{p.banos ? `${p.banos} baños · ` : ''}{p.metros ? `${p.metros} m²` : ''}</p><p>{p.descripcion}</p><a className="button primary" href={`https://wa.me/5491161704927?text=${encodeURIComponent(`Hola Adriana, quisiera consultar por ${p.titulo}`)}`} target="_blank" rel="noreferrer">Consultar</a>{isAdmin && <div className="adminActions"><button onClick={() => editProperty(p)}>Editar</button><button onClick={() => deleteProperty(p.id)}>Eliminar</button></div>}</div></article>) : <p className="empty">Todavía no hay propiedades publicadas. Próximamente vas a encontrar acá las oportunidades disponibles.</p>}</div>
      </section>
      <section className="about" id="nosotros"><div><p className="eyebrow">QUIÉN TE ACOMPAÑA</p><h2>Hola, soy Adriana.</h2><p>Soy gestora inmobiliaria y mi compromiso es acompañarte con responsabilidad, claridad y atención personalizada en cada decisión.</p><p><b>Atención virtual y presencial · Todas las zonas.</b></p></div><div className="aboutCard">En <b>KT Gestión Inmobiliaria</b> te acompaño en operaciones de compra, venta y alquiler, buscando que cada paso sea claro y que encuentres la opción adecuada para vos.</div></section>
      <section className="contact" id="contacto"><div><p className="eyebrow light">ESTAMOS PARA AYUDARTE</p><h2>Hablemos de tu próximo paso.</h2><p>Adriana Gómez · Gestora inmobiliaria<br/>Atención virtual y presencial · Todas las zonas</p><p>WhatsApp: 11 6170-4927<br/>Instagram: @adriana.ktgestion<br/>Email: trami0707@gmail.com</p></div><div className="actions"><a className="button primary" href="https://wa.me/5491161704927" target="_blank" rel="noreferrer">WhatsApp</a><a className="button outline" href="https://www.instagram.com/adriana.ktgestion/" target="_blank" rel="noreferrer">Instagram</a></div></section>
      <section className="adminSection" id="admin">{notice && <p className="notice">{notice}</p>}{!isAdmin && loginOpen && <form className="loginCard" onSubmit={signIn}><h2>Acceso de administración</h2><label>Correo electrónico<input type="email" value={email} onChange={e => setEmail(e.target.value)} required/></label><label>Contraseña<input type="password" value={password} onChange={e => setPassword(e.target.value)} required/></label><div className="actions"><button className="button primary" type="submit">Ingresar</button><button className="button secondary" type="button" onClick={() => setLoginOpen(false)}>Cerrar</button></div></form>}
        {isAdmin && <div className="adminCard"><div className="adminHeading"><div><p className="eyebrow">PANEL PRIVADO</p><h2>Administración de propiedades</h2><p>Sesión: {userEmail}</p></div><button className="button secondary" onClick={signOut}>Cerrar sesión</button></div><form onSubmit={saveProperty} className="propertyForm"><h3>{editing === null ? 'Agregar una propiedad' : 'Editar propiedad'}</h3><div className="formGrid"><label>Título<input value={form.titulo} onChange={e => setForm({...form,titulo:e.target.value})} required/></label><label>Operación<select value={form.operacion} onChange={e => setForm({...form,operacion:e.target.value as 'venta'|'alquiler'})}><option value="venta">Venta</option><option value="alquiler">Alquiler</option></select></label><label>Tipo<select value={form.tipo} onChange={e => setForm({...form,tipo:e.target.value})}>{['Casa','Departamento','Terreno','Local','PH','Otro'].map(v=><option key={v}>{v}</option>)}</select></label><label>Dirección / ubicación<input value={form.direccion} onChange={e => setForm({...form,direccion:e.target.value})} required/></label><label>Precio<input type="number" min="0" value={form.precio} onChange={e => setForm({...form,precio:e.target.value})}/></label><label>Moneda<select value={form.moneda} onChange={e => setForm({...form,moneda:e.target.value})}><option>USD</option><option>ARS</option></select></label><label>Ambientes<input type="number" min="0" value={form.ambientes} onChange={e => setForm({...form,ambientes:e.target.value})}/></label><label>Baños<input type="number" min="0" value={form.banos} onChange={e => setForm({...form,banos:e.target.value})}/></label><label>Superficie (m²)<input type="number" min="0" value={form.metros} onChange={e => setForm({...form,metros:e.target.value})}/></label><label>Foto<input type="file" accept="image/*" onChange={e => setPhoto(e.target.files?.[0] || null)}/></label><label className="full">Descripción<textarea rows={4} value={form.descripcion} onChange={e => setForm({...form,descripcion:e.target.value})}/></label></div><div className="actions"><button className="button primary" disabled={saving}>{saving ? 'Guardando…' : 'Guardar propiedad'}</button><button className="button secondary" type="button" onClick={() => {setEditing(null);setForm(emptyForm);setPhoto(null);}}>Limpiar</button></div></form></div>}
      </section>
    </main><footer>KT Gestión Inmobiliaria · Adriana Gómez · WhatsApp 11 6170-4927</footer>
  </>;
}
