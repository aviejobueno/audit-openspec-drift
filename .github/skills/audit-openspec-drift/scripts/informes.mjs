export const estados = {
  verificado:'Verificado', divergencia:'Divergencia confirmada', indicio:'Indicio',
  sin_evidencia:'Sin evidencia suficiente', decision:'Decisión pendiente'
};
const niveles=['P0','P1','P2','P3'];
function texto(obj, campos) {
  for (const k of campos) {
    if (typeof obj?.[k]!=='string' || !obj[k].trim() || obj[k].length>6000)
      throw Error('Falta texto válido en '+k+' para '+(obj?.id||'el lote')+'.');
  }
}
function claves(obj, lista) {
  if (!obj || typeof obj!=='object' || Object.keys(obj).some(k=>!lista.includes(k)))
    throw Error('Revisa el formato de la respuesta. Hay campos desconocidos.');
}
export function validar(p,lote,doc) {
  claves(doc,['ejecucion','lote','revision','inversa','resultados','hallazgos']);
  if (doc.ejecucion!==p.ejecucion || doc.lote!==lote.id) throw Error('La ejecución o el lote no coincide con el pendiente.');
  texto(doc,['revision','inversa']);
  if (!Array.isArray(doc.resultados) || !Array.isArray(doc.hallazgos)) throw Error('Se requieren resultados y hallazgos como listas.');
  const esperados = new Map(lote.filas.map(f=>[f.id,f]));
  const campos=['esperado','observado','evidencia','prueba','accion'];
  for (const r of doc.resultados) {
    claves(r,['id','estado','riesgo','resultado',...campos]);
    const f=esperados.get(r.id);
    if (!f) throw Error('ID repetido o ajeno al lote.');
    esperados.delete(r.id);
    texto(r,campos);
    if (!Object.hasOwn(estados,r.estado) || !['pasa','falla','no_ejecutada','inconclusa'].includes(r.resultado))
      throw Error('Estado o resultado no reconocido en '+r.id);
    if (r.estado==='verificado' ? r.riesgo!=='-' : !niveles.includes(r.riesgo))
      throw Error('Usa riesgo - solo para verificado y P0 a P3 para el resto. '+r.id);
    if ((r.estado==='verificado' && r.resultado!=='pasa') || (r.estado==='divergencia' && r.resultado!=='falla'))
      throw Error('El veredicto no corresponde al resultado de la comprobación en '+r.id);
    if (f.tipo==='documento' && ['verificado','divergencia'].includes(r.estado))
      throw Error('Un documento sin requisitos legibles necesita revisión manual.');
  }
  if (esperados.size) throw Error('Faltan resultados para '+[...esperados.keys()].join(', '));
  for (const h of doc.hallazgos) {
    claves(h,['riesgo','descripcion','evidencia','accion']);
    texto(h,['descripcion','evidencia','accion']);
    if (!niveles.includes(h.riesgo)) throw Error('Se requiere P0 a P3 en hallazgos.');
  }
}

function md(x) {
  return String(x).replace(/[\r\n\t]+/g,' ').replace(/&/g,'&amp;')
    .replace(/[<>|`\\*_[\]#!]/g,c=>'&#'+c.charCodeAt(0)+';');
}
const linea = (...celdas) => '| '+celdas.join(' | ')+' |';
const referencia = l => '[Lote '+l.id+'](lotes/'+l.id+'.md)';
const fechaBase = p => 'OpenSpec '+p.version+' · '+p.fecha+' · Ejecución '+p.ejecucion;
const contexto = p => [fechaBase(p),'',
  'Código · '+(p.base.codigo.head || 'sin commit')+' · Huella '+p.base.codigo.huella.slice(0,16),
  ...(p.base.specs ? ['','Specs · '+(p.base.specs.head||'sin commit')+' · Huella '+p.base.specs.huella.slice(0,16)] : [])];
function vincular(l,d) {
  const resultados=new Map(d?.resultados.map(r=>[r.id,r]));
  return l.filas.map(f=>[f,resultados.get(f.id)]);
}
export function informe(p,l,d) {
  const out=['# '+l.id+' · '+md(l.capacidad),'',...contexto(p),'','[Resumen](../resumen.md) · [Cobertura](../cobertura.md)',
    '','## Revisión y límites','',md(d.revision),'','## Contraste inverso','',md(d.inversa)];
  if (l.ruta) out.push('','Documento · '+md(l.ruta));
  for (const [f,r] of vincular(l,d)) {
    out.push('','## '+f.id+' · '+md(f.escenario),'',
      '**'+estados[r.estado]+'**'+(r.riesgo!=='-'?' · '+r.riesgo:''),'',
      'Requisito · '+md(f.requisito),'',
      '- Esperado · '+md(r.esperado),'- Observado · '+md(r.observado),
      '- Evidencia · '+md(r.evidencia),'- Comprobación · '+md(r.prueba)+' · '+md(r.resultado.replaceAll('_',' ')),
      '- Siguiente acción · '+md(r.accion));
  }
  out.push('','## Otros hallazgos','');
  if (!d.hallazgos.length) out.push('Sin hallazgos adicionales comunicados.');
  for (const h of d.hallazgos) out.push('- **'+h.riesgo+'** · '+md(h.descripcion)+' · '+md(h.evidencia)+' · '+md(h.accion));
  return out.join('\n')+'\n';
}
export function consolidar(p,datos) {
  const siguiente=p.lotes.find(l=>!datos.has(l.id))?.id || null;
  const cuentas=Object.fromEntries(Object.keys(estados).map(k=>[k,0]));
  const plan=['# Plan de auditoría','',...contexto(p),'',
    'Orden por capacidad y prioridad estimada. El cierre concilia los resultados entre capacidades.','',
    '| Lote | Capacidad | Entradas | Estado |','|---|---|---:|---|'];
  const matriz=['# Cobertura','',fechaBase(p),'',
    'Las entradas de documento o requisito sin escenarios se contabilizan aparte.','',
    '| ID | Capacidad | Requisito | Escenario o incidencia | Tipo | Estado | Lote |','|---|---|---|---|---|---|---|'];
  const acciones=[];
  let revisados=0, extras=0, extrasRevisadas=0;
  for (const l of p.lotes) {
    const d=datos.get(l.id);
    const ref=d?referencia(l):l.id;
    plan.push(linea(ref,md(l.capacidad),l.filas.length,d?'Guardado':(l.id===siguiente?'Siguiente':'Pendiente')));
    for (const [f,r] of vincular(l,d)) {
      matriz.push(linea(f.id,md(l.capacidad),md(f.requisito),md(f.escenario),f.tipo,r?estados[r.estado]:'Pendiente',ref));
      if (f.tipo!=='escenario') extras++;
      if (!r) continue;
      if (f.tipo==='escenario') { revisados++; cuentas[r.estado]++; }
      else extrasRevisadas++;
      if (r.estado!=='verificado') acciones.push([r.riesgo,f.id,md(l.capacidad),estados[r.estado],md(r.accion),ref]);
    }
    for (const [i,h] of (d?.hallazgos||[]).entries())
      acciones.push([h.riesgo,l.id+'-H'+(i+1),md(l.capacidad),md(h.descripcion),md(h.accion),ref]);
  }
  acciones.sort((a,b)=>a[0].localeCompare(b[0])||a[1].localeCompare(b[1]));
  const pendientes=['# Acciones recomendadas','',fechaBase(p),'',
    'Los riesgos son estimaciones del revisor. Las acciones aún requieren decisión o ejecución.','',
    '| Riesgo | ID | Capacidad | Motivo | Acción | Informe |','|---|---|---|---|---|---|',
    ...acciones.map(a=>linea(...a))];
  if (!acciones.length) pendientes.push('','Sin acciones registradas en los lotes terminados.');
  plan.push('','## Cambios activos','',...p.activos.map(x=>'- '+md(x)));
  if (!p.activos.length) plan.push('Ninguno.');
  plan.push('','## Antecedentes archivados','',...p.archivo.map(x=>'- '+md(x)));
  if (!p.archivo.length) plan.push('Ninguno.');
  const estado={id:p.id,ejecucion:p.ejecucion,siguiente,guardados:datos.size,total:p.lotes.length,
    escenarios:p.escenarios,revisados,estados:cuentas,avisos:p.avisos.length,acciones:acciones.length,
    criticas:acciones.filter(a=>a[0]==='P0').length};
  const titulo=siguiente?'En curso':p.avisos.length?'Lotes terminados con avisos de alcance':'Lotes terminados';
  const resumen=['# Auditoría histórica · '+md(p.id),'','**'+titulo+'** · '+datos.size+' de '+p.lotes.length+' lotes, incluido el cierre.',
    '',...contexto(p),'','[Plan](plan.md) · [Cobertura](cobertura.md) · [Acciones](remediacion.md)',
    '','## Cobertura de escenarios','',
    'Capacidades · '+p.capacidades+' | Requisitos · '+p.requisitos+' | Escenarios clasificados · '+revisados+' de '+p.escenarios+' | Entradas adicionales revisadas · '+extrasRevisadas+' de '+extras,
    '','| Estado | Escenarios |','|---|---:|',...Object.entries(cuentas).map(([k,n])=>linea(estados[k],n)),
    linea('Pendiente',p.escenarios-revisados),'','Clasificar un escenario no acredita su cumplimiento. Los resultados se limitan a las pruebas y al entorno citados.',
    '','## Prioridades','','Acciones registradas · '+acciones.length+' | Riesgo P0 · '+estado.criticas,
    ...acciones.slice(0,5).map(a=>'- **'+a[0]+'** · '+a[1]+' · '+a[4]+' · '+a[5]),
    '','## Alcance e incidencias','',...p.avisos.map(x=>'- '+md(x))];
  if (!p.avisos.length) resumen.push('Sin avisos automáticos de inventario. Revisar también los límites de cada informe.');
  if (siguiente) resumen.push('','Siguiente lote · '+siguiente);
  else resumen.push('','## [Conciliación final](lotes/cierre.md)','',md(datos.get('cierre').revision),'',md(datos.get('cierre').inversa));
  return {estado, textos:{'resumen.md':resumen,'plan.md':plan,'cobertura.md':matriz,'remediacion.md':pendientes}};
}
