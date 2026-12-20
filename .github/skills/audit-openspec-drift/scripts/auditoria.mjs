// Ejecución local. No inicia ningún modelo ni conexión de red.
import { closeSync, existsSync, fsyncSync, linkSync, lstatSync, mkdirSync, openSync, readFileSync,
  realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hostname } from 'node:os';
import { base, comprobarBase, comprobarVersion, crearPlan } from './plan.mjs';
import { validar, consolidar, informe } from './informes.mjs';

const [comando,...args]=process.argv.slice(2);
const opciones=new Map();
const json=x=>JSON.stringify(x,null,2)+'\n';
const mostrar=x=>process.stdout.write(json(x));
function parametros() {
  const usos=['auditar','reanudar','guardar','estado','reconstruir','ejecutar'];
  if (!usos.includes(comando)) throw Error('Usa '+usos.join(', ')+'. Consulta references/historica.md.');
  for(let i=0;i<args.length;i+=2) {
    const k=args[i],v=args[i+1];
    if (!['--id','--tamano','--store','--motor','--limite'].includes(k) || !v || v.startsWith('--') || opciones.has(k))
      throw Error('Parámetros inválidos.');
    opciones.set(k,v);
  }
  for(const k of ['--id','--store']) if (opciones.has(k) && !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,80}$/.test(opciones.get(k)))
    throw Error('Usa letras, números, guiones y guiones bajos en '+k+'.');
  for(const k of ['--tamano','--limite']) if (opciones.has(k) && !/^[1-9]\d{0,3}$/.test(opciones.get(k)))
    throw Error(k+' debe ser un entero positivo menor que 10000.');
  const motor=opciones.get('--motor');
  if (comando==='ejecutar') {
    if (!motor || !isAbsolute(motor) || !motor.endsWith('.mjs') || !lstatSync(motor).isFile())
      throw Error('ejecutar requiere --motor con ruta absoluta a un adaptador .mjs autorizado.');
  } else if (motor || opciones.has('--limite')) throw Error('--motor y --limite solo se usan con ejecutar.');
}
function directorio(ruta,crear) {
  if (crear && !existsSync(ruta)) mkdirSync(ruta,{mode:0o700});
  if (!existsSync(ruta) || !lstatSync(ruta).isDirectory()) throw Error('Directorio ausente o enlace no permitido. '+ruta);
}
function leer(ruta) {
  if (!lstatSync(ruta).isFile()) throw Error('Se esperaba un archivo normal en '+ruta);
  return readFileSync(ruta,'utf8');
}
function atomico(ruta,texto,nuevo=false) {
  const temporal=ruta+'.'+randomUUID()+'.tmp';
  const fd=openSync(temporal,'wx',0o600);
  try {
    try { writeFileSync(fd,texto); fsyncSync(fd); } finally { closeSync(fd); }
    // Un resultado publicado nunca se sustituye, aunque dos procesos intenten guardarlo.
    if (nuevo) linkSync(temporal,ruta);
    else renameSync(temporal,ruta);
  } finally { if (existsSync(temporal)) unlinkSync(temporal); }
}
function publicar(ruta,datos) {
  const huella=createHash('sha256').update(json(datos)).digest('hex');
  atomico(ruta,json({huella,datos}),true);
}
function recuperar(ruta) {
  const {huella,datos}=JSON.parse(leer(ruta));
  if (!datos || createHash('sha256').update(json(datos)).digest('hex')!==huella)
    throw Error('Archivo incompleto o modificado. Restaura la copia original de '+ruta);
  return datos;
}
function bloquear(dir) {
  const ruta=join(dir,'en-curso.json');
  if (existsSync(ruta)) {
    const previo=JSON.parse(leer(ruta));
    if (previo.host!==hostname() || !Number.isSafeInteger(previo.pid) || previo.pid<=0) throw Error('Comprueba el bloqueo de la ejecución en '+ruta);
    let vivo=true;
    try { process.kill(previo.pid,0); } catch(e) { if(e.code==='ESRCH') vivo=false; }
    if (vivo) throw Error('Ya hay un proceso trabajando en esta auditoría.');
    unlinkSync(ruta);
  }
  const token=json({host:hostname(),pid:process.pid,token:randomUUID()});
  atomico(ruta,token,true);
  return ()=>{ if(existsSync(ruta) && leer(ruta)===token) unlinkSync(ruta); };
}

function trabajo(p,l,dir) {
  return {
    accion:l.id==='cierre'?'conciliar':'revisar',ejecucion:p.ejecucion,lote:l.id,
    informes:dir,skill:fileURLToPath(new URL('../SKILL.md',import.meta.url)),
    almacen:p.almacen,store:p.store,base:p.base,capacidad:l.capacidad,ruta:l.ruta,filas:l.filas,
    activos:p.activos,archivo:p.archivo.length,avisos:p.avisos.length,
    instruccion:l.id==='cierre'
      ?'Revisa plan.md, cobertura.md, remediacion.md y los informes. Concilia omisiones, riesgos y contradicciones entre capacidades. No repitas hallazgos.'
      :'Lee la spec original y el contexto relevante. Aplica la skill a cada ID y contrasta en sentido inverso. Devuelve solo el JSON de references/historica.md.'
  };
}
function operar(id,dir) {
  const destino=join(dir,'plan.json'), carpeta=join(dir,'lotes');
  const consulta=comando==='estado';
  directorio(carpeta,!consulta);
  if (!existsSync(destino)) {
    if (!['auditar','ejecutar'].includes(comando)) throw Error('Sin plan. Inicia con auditar.');
    const plan=crearPlan(id,Number(opciones.get('--tamano')||8),opciones.get('--store')||'');
    publicar(destino,plan);
  }
  const p=recuperar(destino);
  if (p.formato!==1 || p.id!==id || p.proyecto!==realpathSync('.')) throw Error('Plan incompatible o de otro proyecto.');
  if ((opciones.has('--tamano') && Number(opciones.get('--tamano'))!==p.tamano) ||
      (opciones.has('--store') && opciones.get('--store')!==p.store)) throw Error('El plan ya existe con otros parámetros. Usa otro --id.');
  const datos=new Map();
  let hueco=false;
  for (const l of p.lotes) {
    const archivo=join(carpeta,l.id+'.json');
    if (!existsSync(archivo)) {
      if (existsSync(join(carpeta,l.id+'.md'))) throw Error('Falta el resultado JSON de '+l.id+'. Restaura la copia antes de reanudar.');
      hueco=true;
      continue;
    }
    if (hueco) throw Error('Falta un lote anterior a '+l.id+'. Restaura el JSON que falta.');
    const d=recuperar(archivo);
    validar(p,l,d);
    datos.set(l.id,d);
  }
  function generar(rehacer=false) {
    for (const l of p.lotes) if (datos.has(l.id)) {
      const archivo=join(carpeta,l.id+'.md');
      if (rehacer || !existsSync(archivo)) atomico(archivo,informe(p,l,datos.get(l.id)));
    }
    const {estado,textos}=consolidar(p,datos);
    for(const [nombre,lineas] of Object.entries(textos)) atomico(join(dir,nombre),lineas.join('\n')+'\n');
    atomico(join(dir,'estado.json'),json(estado));
    return estado;
  }
  if (consulta) return mostrar({...consolidar(p,datos).estado,informes:dir});
  if (comando==='reconstruir') return mostrar(generar(true));
  comprobarVersion();
  comprobarBase(p);
  const siguiente=()=>p.lotes[datos.size];
  function guardar(respuesta) {
    const l=siguiente();
    if (!l) throw Error('La auditoría ya terminó.');
    let d;
    try { d=JSON.parse(respuesta); } catch { throw Error('JSON de respuesta inválido. El lote sigue pendiente.'); }
    validar(p,l,d);
    comprobarBase(p);
    publicar(join(carpeta,l.id+'.json'),d);
    datos.set(l.id,d);
    return generar();
  }
  let estado;
  if (comando==='guardar') estado=guardar(readFileSync(0,'utf8'));
  else estado=generar();
  if (comando==='ejecutar') {
    const limite=Number(opciones.get('--limite')||Infinity);
    for(let n=0;siguiente() && n<limite;n++) {
      const tarea=trabajo(p,siguiente(),dir);
      const r=spawnSync(process.execPath,[opciones.get('--motor')],{
        input:json(tarea),encoding:'utf8',timeout:3600000,windowsHide:true,maxBuffer:16*1024*1024,
        stdio:['pipe','pipe','inherit']
      });
      if (r.status!==0 || r.error) throw Error('Motor interrumpido en '+tarea.lote+'. Repite ejecutar para reanudar.');
      estado=guardar(r.stdout);
      process.stderr.write('Guardado '+tarea.lote+' · '+estado.guardados+'/'+estado.total+'\n');
    }
    return mostrar({...estado,informes:dir});
  }
  if (siguiente()) return mostrar(trabajo(p,siguiente(),dir));
  mostrar({accion:'finalizada',...estado,informes:dir});
}
function main() {
  parametros();
  const id=opciones.get('--id')||'historica';
  const crear=['auditar','ejecutar'].includes(comando);
  const raiz=resolve(base), dir=join(raiz,id);
  const nueva=!existsSync(raiz);
  directorio(raiz,crear);
  if (nueva) atomico(join(raiz,'.gitignore'),'*\n',true);
  else if (!existsSync(join(raiz,'.gitignore')) || !leer(join(raiz,'.gitignore')).split(/\r?\n/).includes('*'))
    throw Error('El directorio de informes existente carece de la regla local de exclusión *. Revisa su privacidad.');
  directorio(dir,crear);
  const liberar=comando==='estado'?()=>{}:bloquear(dir);
  try { operar(id,dir); } finally { liberar(); }
}
try { main(); } catch(e) {
  console.error('Auditoría detenida. '+e.message);
  process.exitCode=1;
}
