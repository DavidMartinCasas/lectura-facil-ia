#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Comprueba que ninguna dependencia NuGet o npm tiene una licencia incompatible con Apache 2.0 (US-20).
// Sin dependencias: lee los project.assets.json de NuGet (tras dotnet restore) y el package-lock.json de npm.
//
//   node .github/scripts/check-licenses.mjs nuget              # tras dotnet restore
//   node .github/scripts/check-licenses.mjs npm                # lee src/LecturaFacil.Web/package-lock.json
//   node .github/scripts/check-licenses.mjs nuget --markdown   # además, imprime la lista en Markdown
//   node .github/scripts/check-licenses.mjs self-test          # casos de prueba de licencias y excepciones
//
// Producción = src/ y evals/ (evals no se distribuye, pero se trata con el mismo rigor) y dependencias npm sin "dev".
// Desarrollo = tests/ y devDependencies.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Permisivas y compatibles con Apache 2.0 (AGENTS.md, secciones 1 y 2; detalle en docs/licencias.md). OFL-1.1:
// fuentes, que se pueden empaquetar con cualquier software. PostgreSQL: licencia de tipo MIT/BSD de Npgsql.
// Ninguna licencia copyleft se acepta de forma general, ni siquiera en desarrollo.
const ALLOWED = new Set([
  'MIT', 'MIT-0', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', '0BSD', 'Unlicense', 'CC0-1.0',
  'BlueOak-1.0.0', 'Zlib', 'PostgreSQL', 'OFL-1.1',
]);
// Excepciones nominativas, solo para paquetes de desarrollo que ya usa el proyecto y no se distribuyen con la
// aplicación. Cada una fija el paquete y su licencia exacta: otro paquete con esa licencia, o este paquete con una
// licencia distinta, hace fallar la CI. Añadir una entrada exige aprobación explícita (ver docs/licencias.md).
const DEVELOPMENT_EXCEPTIONS = [
  // Motor de los tests de accesibilidad (Playwright). Solo se ejecuta en los tests.
  { name: /^axe-core$/, license: 'MPL-2.0' },
  // Minificador de CSS de Vite, que trae @angular/build, con sus binarios por plataforma. Solo en la compilación.
  { name: /^lightningcss(-[a-z0-9-]+)?$/, license: 'MPL-2.0' },
  // Datos de compatibilidad de navegadores de browserslist (vía @angular/build). Licencia de datos, no copyleft.
  { name: /^caniuse-lite$/, license: 'CC-BY-4.0' },
];

// Paquetes NuGet que no declaran una expresión SPDX en su .nuspec (solo una URL o un fichero). Cada entrada se ha
// comprobado a mano en el repositorio del paquete para esa versión exacta: una versión nueva sale como "desconocida"
// y la CI falla hasta que alguien la revise.
const REVIEWED_NUGET = new Map([
  ['netarchtest.rules/1.3.2', 'MIT'], // https://github.com/BenMorris/NetArchTest/blob/master/LICENSE
]);
// URLs de licencia antiguas que equivalen a una licencia concreta.
const LICENSE_URLS = new Map([
  ['https://licenses.nuget.org/mit', 'MIT'],
  ['https://licenses.nuget.org/apache-2.0', 'Apache-2.0'],
  ['https://opensource.org/licenses/mit', 'MIT'],
  ['http://opensource.org/licenses/mit-license.php', 'MIT'],
  ['https://www.apache.org/licenses/license-2.0', 'Apache-2.0'],
  ['http://www.apache.org/licenses/license-2.0', 'Apache-2.0'],
  ['https://github.com/dotnet/corefx/blob/master/license.txt', 'MIT'],
  ['https://github.com/dotnet/standard/blob/master/license.txt', 'MIT'],
  ['http://go.microsoft.com/fwlink/?linkid=833178', 'MIT'], // licencia MIT de .NET Core (paquetes System.* antiguos)
]);

const WEB_LOCKFILE = 'src/LecturaFacil.Web/package-lock.json';

// Evalúa una expresión SPDX respetando los paréntesis: OR (basta una alternativa permitida) tiene menos precedencia
// que AND (todas deben estarlo). Falla cerrado: WITH, operadores en minúsculas o una expresión mal formada se rechazan.
function isAllowed(expression) {
  const tokens = expression.match(/\(|\)|[^\s()]+/g) ?? [];
  let position = 0;
  const accepts = license => ALLOWED.has(license);

  const parseOr = () => {
    let allowed = parseAnd();
    while (tokens[position] === 'OR') {
      position++;
      allowed = parseAnd() || allowed;
    }
    return allowed;
  };
  const parseAnd = () => {
    let allowed = parseTerm();
    while (tokens[position] === 'AND') {
      position++;
      allowed = parseTerm() && allowed;
    }
    return allowed;
  };
  const parseTerm = () => {
    const token = tokens[position++];
    if (token === '(') {
      const allowed = parseOr();
      if (tokens[position++] !== ')') {
        throw new Error('paréntesis sin cerrar');
      }
      return allowed;
    }
    if (token === undefined || ['AND', 'OR', 'WITH', ')'].includes(token)) {
      throw new Error('expresión incompleta');
    }
    return accepts(token);
  };

  try {
    const allowed = parseOr();
    return position === tokens.length && allowed;
  } catch {
    return false;
  }
}

// Un paquete se acepta si su licencia es permisiva o si es una excepción nominativa de desarrollo con su licencia exacta.
function isPackageAllowed({ name, license, development }) {
  return isAllowed(license)
    || (development && DEVELOPMENT_EXCEPTIONS.some(exception => exception.name.test(name) && exception.license === license));
}

function selfTest() {
  const pkg = (license, name = 'paquete', development = false) => ({ name, license, development });
  const cases = [
    [pkg('MIT'), true],
    [pkg('(MIT OR Apache-2.0)'), true],
    [pkg('(Apache-2.0 AND BSD-3-Clause)'), true],
    [pkg('GPL-3.0-only'), false],
    [pkg('MIT OR GPL-3.0-only'), true],
    [pkg('GPL-3.0-only AND (MIT OR BSD-3-Clause)'), false],
    [pkg('(MIT OR GPL-3.0-only) AND AGPL-3.0-only'), false],
    [pkg('MIT AND (GPL-2.0-only OR Apache-2.0)'), true],
    [pkg('Apache-2.0 WITH LLVM-exception'), false],
    [pkg('MIT or GPL-3.0-only'), false],
    [pkg('(MIT'), false],
    [pkg(''), false],
    [pkg('desconocida', 'paquete', true), false],
    [pkg('MPL-2.0', 'paquete', true), false],
    [pkg('MPL-2.0', 'axe-core', false), false],
    [pkg('MPL-2.0', 'axe-core', true), true],
    [pkg('GPL-3.0-only', 'axe-core', true), false],
    [pkg('MPL-2.0', 'lightningcss-linux-x64-gnu', true), true],
    [pkg('MPL-2.0', 'lightningcss-evil/../x', true), false],
    [pkg('CC-BY-4.0', 'caniuse-lite', true), true],
    [pkg('CC-BY-4.0', 'otros-datos', true), false],
  ];
  const failed = cases.filter(([candidate, expected]) => isPackageAllowed(candidate) !== expected);
  for (const [candidate, expected] of failed) {
    console.log(`::error::isPackageAllowed(${JSON.stringify(candidate)}) debería ser ${expected}.`);
  }
  console.log(`Autoprueba: ${cases.length - failed.length} de ${cases.length} casos correctos.`);
  process.exit(failed.length === 0 ? 0 : 1);
}

function npmPackages() {
  const lock = JSON.parse(readFileSync(WEB_LOCKFILE, 'utf8'));
  return Object.entries(lock.packages)
    .filter(([path]) => path !== '')
    .map(([path, info]) => ({
      name: info.name ?? path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length),
      version: info.version,
      license: typeof info.license === 'string' ? info.license : 'desconocida',
      // Solo "dev": "devOptional" también puede estar en un árbol opcional de producción.
      development: info.dev === true,
    }));
}

function nuspecLicense(nuspec, id, version) {
  const expression = nuspec.match(/<license\b[^>]*\btype="expression"[^>]*>([^<]+)<\/license>/i);
  if (expression) {
    return expression[1].trim();
  }
  const reviewed = REVIEWED_NUGET.get(`${id}/${version}`.toLowerCase());
  if (reviewed) {
    return reviewed;
  }
  const url = nuspec.match(/<licenseUrl>([^<]+)<\/licenseUrl>/i);
  return (url && LICENSE_URLS.get(url[1].trim().toLowerCase())) ?? 'desconocida';
}

function nugetPackages() {
  const projects = ['src', 'evals', 'tests'].flatMap(root => readdirSync(root, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => ({ assets: join(root, entry.name, 'obj', 'project.assets.json'), development: root === 'tests' }))
    .filter(project => existsSync(project.assets)));
  if (projects.length === 0) {
    throw new Error('No hay ningún project.assets.json: ejecuta antes dotnet restore.');
  }

  const packages = new Map();
  for (const project of projects) {
    const assets = JSON.parse(readFileSync(project.assets, 'utf8'));
    const folders = Object.keys(assets.packageFolders);
    for (const [key, library] of Object.entries(assets.libraries)) {
      if (library.type !== 'package') {
        continue;
      }
      const [id, version] = key.split('/');
      const known = packages.get(key);
      if (known) {
        known.development &&= project.development;
        continue;
      }
      const nuspecPath = folders.map(folder => join(folder, library.path, `${id.toLowerCase()}.nuspec`)).find(existsSync);
      const license = nuspecPath ? nuspecLicense(readFileSync(nuspecPath, 'utf8'), id, version) : 'desconocida';
      packages.set(key, { name: id, version, license, development: project.development });
    }
  }
  return [...packages.values()];
}

function printMarkdown(packages) {
  for (const development of [false, true]) {
    const group = packages.filter(p => p.development === development).sort((a, b) => a.name.localeCompare(b.name));
    console.log(`\n### ${development ? 'Desarrollo y tests' : 'Producción'} (${group.length} paquetes)\n`);
    console.log('| Paquete | Versión | Licencia |\n|---|---|---|');
    for (const p of group) {
      console.log(`| ${p.name} | ${p.version} | ${p.license} |`);
    }
  }
}

function printSummary(ecosystem, packages) {
  for (const development of [false, true]) {
    const counts = new Map();
    for (const p of packages.filter(p => p.development === development)) {
      counts.set(p.license, (counts.get(p.license) ?? 0) + 1);
    }
    const summary = [...counts].sort((a, b) => b[1] - a[1]).map(([license, n]) => `${license}: ${n}`).join(', ');
    console.log(`${ecosystem} · ${development ? 'desarrollo' : 'producción'} → ${summary || 'ninguna'}`);
  }
}

const [ecosystem, ...flags] = process.argv.slice(2);
if (ecosystem === 'self-test') {
  selfTest();
}
const sources = { npm: npmPackages, nuget: nugetPackages };
if (!sources[ecosystem]) {
  console.error('Uso: check-licenses.mjs <nuget|npm> [--markdown] | self-test');
  process.exit(2);
}

const packages = sources[ecosystem]();
printSummary(ecosystem, packages);
if (flags.includes('--markdown')) {
  printMarkdown(packages);
}

const rejected = packages.filter(p => !isPackageAllowed(p));
for (const p of rejected) {
  console.log(`::error::${p.name} ${p.version}: licencia "${p.license}" no permitida${p.development ? ' (desarrollo)' : ''}.`);
}
if (rejected.length > 0) {
  console.log('Revisa AGENTS.md (secciones 1 y 2) y docs/licencias.md antes de añadir o actualizar una dependencia.');
  process.exit(1);
}
console.log(`${ecosystem}: ${packages.length} paquetes con licencias compatibles con Apache 2.0.`);
