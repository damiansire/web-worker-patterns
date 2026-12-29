#!/usr/bin/env node
/**
 * Guard de boundaries con auto-verificación (lección ECC: "testeá que tu verificador verifica").
 *
 * Contexto: al subir a TypeScript 6, dependency-cruiser 16 dejó de parsear las fuentes
 * y empezó a cruzar 0 módulos EN SILENCIO: el check seguía dando ✓ mientras la regla de
 * oro (core/ ⇏ themes/) quedaba sin vigilar. Un check que pasa sin revisar nada es peor
 * que uno que falla. Este wrapper corre depcruise en JSON y FALLA ruidosamente si:
 *   1. cruzó menos módulos de los esperados (parser roto / glob vacío), o
 *   2. hay violaciones de severidad error.
 *
 * Correr con: `npm run lint:boundaries`
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

// A fixed floor, far below what there is: it catches a cruiser that sees next to nothing, not one
// that misses a part.
// Override por env (WWP_MIN_MODULES) para que CI pueda apretar el umbral o para testear.
const MIN_MODULES = Number(process.env.WWP_MIN_MODULES) || 50;

// Invocamos el entry .mjs del cruiser con el mismo node (sin shell) para evitar
// los shims .cmd/.bin y la deprecación de spawn con shell:true. El paquete bloquea
// require.resolve por su mapa de exports, así que ubicamos el bin en node_modules.
// La ruta del bin se lee de su package.json y no se escribe a mano: la versión 18
// le cambió el nombre al archivo y una ruta fija dejó al gate sin poder correr.
const home = path.resolve('node_modules/dependency-cruiser');
const manifest = path.join(home, 'package.json');
if (!existsSync(manifest)) {
  console.error(`✗ boundaries: no encuentro el cruiser en ${home}. ¿Corriste npm install?`);
  process.exit(1);
}
const bin = JSON.parse(readFileSync(manifest, 'utf8')).bin?.depcruise;
const cli = bin ? path.join(home, bin) : '';
if (!cli || !existsSync(cli)) {
  console.error(
    `✗ boundaries: el cruiser instalado no declara un bin "depcruise" que exista (${cli || 'sin bin'}).`,
  );
  process.exit(1);
}

const res = spawnSync(
  process.execPath,
  [cli, 'src', '--config', '.dependency-cruiser.cjs', '--output-type', 'json'],
  { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
);

if (res.error) {
  console.error('✗ boundaries: no se pudo ejecutar dependency-cruiser:', res.error.message);
  process.exit(1);
}

let report;
try {
  report = JSON.parse(res.stdout);
} catch {
  console.error('✗ boundaries: la salida de dependency-cruiser no es JSON parseable.');
  console.error(res.stdout?.slice(0, 500) ?? '(stdout vacío)');
  console.error(res.stderr?.slice(0, 500) ?? '');
  process.exit(1);
}

const summary = report.summary ?? {};
const cruised = summary.totalCruised ?? 0;
const violations = summary.violations ?? [];
const errorCount = summary.error ?? 0;

// (1) Self-test: el guard tiene que estar mirando algo real.
if (cruised < MIN_MODULES) {
  console.error(
    `✗ boundaries: solo se cruzaron ${cruised} módulos (esperado >= ${MIN_MODULES}).\n` +
      '  Esto NO es un pase limpio: el cruiser casi seguro no puede parsear las fuentes\n' +
      '  (¿desfase de versión de TypeScript? reinstalá dependency-cruiser@latest).',
  );
  process.exit(1);
}

// (2) Violaciones reales de la regla de oro u otras reglas error.
if (errorCount > 0) {
  console.error(
    `✗ boundaries: ${errorCount} violación(es) de severidad error sobre ${cruised} módulos:\n`,
  );
  for (const v of violations) {
    if (v.rule?.severity !== 'error') continue;
    console.error(`  [${v.rule.name}] ${v.from} → ${v.to}`);
  }
  process.exit(1);
}

console.log(
  `✓ boundaries OK: ${cruised} módulos cruzados, 0 violaciones error (regla de oro intacta).`,
);
