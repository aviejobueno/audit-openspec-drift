// El plan se conserva durante toda la ejecución. Los IDs solo son estables dentro del plan.
import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

export const base = '.auditorias-openspec';
const stdio = { encoding:'utf8', maxBuffer:64*1024*1024, timeout:120000, windowsHide:true };
function cli(args, tolerarFallo = false) {
  const win = process.platform === 'win32';
  if (win && args.some(a => !/^[a-zA-Z0-9._/-]+$/.test(a))) throw Error('Argumento incompatible con el lanzador de Windows.');
  const r = spawnSync(win ? 'cmd.exe' : 'openspec', win ? ['/d','/c','openspec',...args] : args,
    { ...stdio, env:{...process.env,OPENSPEC_TELEMETRY:'0',OPENSPEC_NO_UPDATE_CHECK:'1'} });
  if (r.error || (r.status !== 0 && !(tolerarFallo && r.status === 1)))
    throw Error('Falló openspec ' + args[0] + '. Comprueba CLI, raíz y permisos.');
  return r.stdout.trim();
}
export function comprobarVersion() {
  const version = cli(['--version']);
  if (version !== '2.3.0') throw Error('El kit espera OpenSpec 2.3.0 en el PATH. Se encontró ' + version);
}
function git(cwd, ...args) {
  const r = spawnSync('git',['--no-optional-locks',...args],{...stdio,cwd});
  return r.status === 0 ? r.stdout : null;
}
const omitidos = new Set([base,'.git','bin','obj','node_modules','.angular','.nuget','.vs','.idea','.venv',
  'coverage','dist','TestResults','__pycache__','.terraform','.cache']);
function recorrido(dir, visitar, omitir = true, prefijo = '') {
  for (const item of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)) {
    if ((omitir && omitidos.has(item.name)) || [base,'.git'].includes(item.name)) continue;
    const nombre = prefijo+item.name, ruta = join(dir,item.name);
    if (item.isDirectory()) recorrido(ruta, visitar, omitir, nombre+'/');
    else visitar(nombre, ruta, item.isFile());
  }
}
function revision(raiz) {
  const hash = createHash('sha256');
  const head = git(raiz,'rev-parse','--verify','HEAD')?.trim() || null;
  const cambios = git(raiz,'status','--porcelain=v1','-z','--no-renames','--untracked-files=all','--','.');
  function entrada(nombre, ruta, regular) {
    hash.update(JSON.stringify(nombre));
    const stat = lstatSync(ruta);
    // Los secretos y ficheros grandes solo aportan metadatos. No se guarda el contenido.
    if (!regular || stat.size > 16*1024*1024 || /(^|\/)(\.env|\.npmrc|\.netrc|secrets?([./]|$)|.*\.(pfx|pem|key)$)/i.test(nombre))
      hash.update(JSON.stringify([stat.size,stat.mtimeMs]));
    else hash.update(createHash('sha256').update(readFileSync(ruta)).digest());
  }
  if (cambios === null) {
    if (head) throw Error('No se pudo determinar el estado de Git.');
    recorrido(raiz, entrada);
  } else {
    const top = git(raiz,'rev-parse','--show-toplevel')?.trim();
    if (!top) throw Error('No se pudo resolver el directorio Git.');
    for (const cambio of cambios.split('\0').filter(Boolean).sort()) {
      const ruta = resolve(top,cambio.slice(3)), nombre = relative(raiz,ruta).split(sep).join('/');
      const partes = nombre.split('/');
      if (partes.includes(base)) continue;
      // Un build no debe invalidar el plan. Si Git ya sigue el archivo, sí se revisa.
      if (cambio.startsWith('?? ') && partes.slice(0,-1).some(d=>omitidos.has(d))) continue;
      hash.update(cambio);
      if (existsSync(ruta)) entrada(nombre,ruta,lstatSync(ruta).isFile());
    }
  }
  // Las specs pueden vivir en directorios ignorados por Git.
  const specs = join(raiz,'openspec');
  if (existsSync(specs)) recorrido(specs,entrada,false);
  return {head,huella:hash.digest('hex')};
}
export function foto(proyecto, almacen) {
  return {codigo:revision(proyecto), ...(almacen===proyecto?{}:{specs:revision(almacen)})};
}
export function comprobarBase(p) {
  if (p.proyecto !== realpathSync('.') || JSON.stringify(foto(p.proyecto,p.almacen)) !== JSON.stringify(p.base))
    throw Error('La revisión o los archivos han cambiado. Conserva los informes previos. Recupera la revisión original o inicia otro --id.');
}

function prioridad(id) {
  if (/tenant|auth|identidad|identit|permiso|aislamiento|isolation|seguridad|security|acceso|access/i.test(id)) return 0;
  if (/cache|datos|data|api|storage|persist|queue|cola|mensaje/i.test(id)) return 1;
  return 2;
}
export function crearPlan(id, tamano, store) {
  comprobarVersion();
  const extra = store ? ['--store',store] : [];
  const leer = (...args) => JSON.parse(cli([...args,'--json',...extra],args[0]==='validate'));
  const proyecto = realpathSync('.');
  const contexto = leer('context');
  const almacen = realpathSync(contexto.root.path);
  const inicial = foto(proyecto,almacen);
  const listado = leer('list','--specs');
  if (almacen !== realpathSync(listado.root.path) || !Array.isArray(listado.specs))
    throw Error('No se pudo comprobar el inventario de la raíz seleccionada.');
  const avisos = new Set();
  const nota = s => avisos.add(s);
  function cambios(archivados) {
    const lista = leer('list',...(archivados?['--archived']:[]));
    if (lista.warnings?.length) nota('Hay advertencias en el listado de cambios. Revisa la estructura.');
    return lista.changes.map(c=>c.name).sort();
  }
  const activos = cambios(false), archivo = cambios(true);
  const validacion = leer('validate','--all','--strict');
  if (!Array.isArray(validacion.items)) throw Error('No se ha podido leer la validación del CLI.');
  for (const item of validacion.items) if (!item.valid) nota('Validación estricta pendiente · '+item.type+' '+item.id);
  if (validacion.summary?.totals?.failed && !avisos.size) nota('Hay errores en la validación estricta.');
  const originales = new Map(listado.specs.map(s=>[s.id,s.requirementCount]));
  if (originales.size !== listado.specs.length) nota('Hay capacidades repetidas en el listado.');
  const fisicos = new Set();
  const specs = join(almacen,'openspec','specs');
  if (existsSync(specs)) recorrido(specs,(nombre,ruta,regular)=>{
    if (!regular) return nota('Enlace o archivo especial sin recorrer · '+nombre);
    if (nombre.endsWith('/spec.md')) fisicos.add(nombre.slice(0,-8));
    else if (/\.md$/i.test(nombre)) nota('Markdown adicional que clasificar · '+nombre);
  },false);
  for (const key of fisicos) if (!originales.has(key)) nota('Fuera del listado del CLI · '+key);
  for (const key of originales.keys()) if (!fisicos.has(key)) nota('Falta el documento esperado · '+key);
  const ids = [...new Set([...originales.keys(),...fisicos])].sort((a,b)=>prioridad(a)-prioridad(b)||a.localeCompare(b,'es'));
  if (!ids.length) throw Error('No se encontraron specs. Comprueba la raíz seleccionada antes de iniciar la auditoría.');
  const lotes = [];
  let requisitos=0, escenarios=0, numero=0;
  for (const capacidad of ids) {
    const filas = [];
    function fila(requisito, escenario, tipo) {
      filas.push({ id:'E'+String(++numero).padStart(5,'0'), requisito, escenario, tipo });
      if (tipo==='escenario') escenarios++;
    }
    let reqs;
    try {
      if (capacidad.startsWith('-') || capacidad.split('/').some(x=>!x||x==='.'||x==='..') || !fisicos.has(capacidad)) throw Error();
      const doc = leer('show',capacidad,'--type','spec','--no-interactive');
      if (doc.id!==capacidad || !Array.isArray(doc.requirements)) throw Error();
      reqs = doc.requirements;
    } catch { nota('Lectura manual necesaria · '+capacidad); }
    if (!reqs?.length) {
      fila('Revisar el documento completo','Sin requisitos legibles','documento');
      nota('Inventario incompleto · '+capacidad);
    } else {
      if (originales.get(capacidad)!==reqs.length) nota('Diferencia en el recuento de requisitos · '+capacidad);
      const nombres=new Set();
      for (const [i,r] of reqs.entries()) {
        requisitos++;
        const req = r.name || 'Requisito '+(i+1);
        if (!r.name || nombres.has(req)) nota('Título de requisito ausente o repetido · '+capacidad);
        nombres.add(req);
        if (!Array.isArray(r.scenarios) || !r.scenarios.length) {
          nota('Faltan escenarios · '+capacidad+' · '+req);
          fila(req,'Sin escenarios detectados','requisito');
          continue;
        }
        const vistos = new Set();
        for (const [j,s] of r.scenarios.entries()) {
          if (!s.name || vistos.has(s.name)) nota('Escenario sin título o repetido · '+capacidad+' · '+req);
          vistos.add(s.name);
          fila(req,s.name || 'Escenario '+(j+1),'escenario');
        }
      }
    }
    for (let i=0;i<filas.length;i+=tamano) lotes.push({
      id:'L'+String(lotes.length+1).padStart(4,'0'),capacidad,
      ruta:'openspec/specs/'+capacidad+'/spec.md', filas:filas.slice(i,i+tamano)
    });
  }
  lotes.push({id:'cierre',capacidad:'Conciliación transversal',filas:[]});
  const p={formato:1,id,ejecucion:randomUUID(),fecha:new Date().toISOString(),version:'2.3.0',proyecto,almacen,
    store,tamano,base:inicial,activos,archivo,avisos:[...avisos],capacidades:ids.length,requisitos,escenarios,lotes};
  comprobarBase(p);
  return p;
}
