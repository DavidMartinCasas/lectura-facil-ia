#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Comprueba que ninguna dependencia NuGet o npm tiene una licencia incompatible con Apache 2.0 (US-20).
// Sin dependencias: lee los project.assets.json de NuGet (tras dotnet restore) y el package-lock.json de npm.
//
//   node .github/scripts/check-licenses.mjs nuget              # tras dotnet restore
//   node .github/scripts/check-licenses.mjs npm                # lee src/LecturaFacil.Web/package-lock.json
//   node .github/scripts/check-licenses.mjs nuget --markdown   # además, imprime la lista en Markdown
//
// Producción = lo que se distribuye (src/ y evals/; dependencias npm sin "dev"). Desarrollo = tests y herramientas.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Permisivas y compatibles con Apache 2.0 (AGENTS.md, sección 1). OFL-1.1: fuentes, que se pueden empaquetar con
// cualquier software. PostgreSQL: licencia de tipo MIT/BSD de Npgsql.
const ALLOWED = new Set([
  'MIT', 'MIT-0', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', '0BSD', 'Unlicense', 'CC0-1.0',
  'BlueOak-1.0.0', 'Zlib', 'PostgreSQL', 'OFL-1.1',
]);
// Solo en desarrollo (no se distribuyen con la aplicación): MPL-2.0 es copyleft por fichero y solo obliga a quien
// modifica esos ficheros; CC-BY-4.0 son los datos de caniuse-lite que usa la compilación.
const ALLOWED_IN_DEVELOPMENT = new Set(['MPL-2.0', 'CC-BY-4.0']);

// Paquetes NuGet que no declaran una expresión SPDX en su .nuspec (solo una URL o un fichero). Cada entrada se ha
// comprobado a mano en el repositorio del paquete; si cambia de versión, revísala otra vez.
const REVIEWED_NUGET = new Map([
  ['netarchtest.rules', 'MIT'], // https://github.com/BenMorris/NetArchTest/blob/master/LICENSE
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

function isAllowed(expression, development) {
  // OR: basta con una alternativa permitida. AND: todas deben estarlo. Sin paréntesis anidados (no aparecen).
  return expression
    .replace(/[()]/g, '')
    .split(/\s+OR\s+/i)
    .some(alternative => alternative.split(/\s+AND\s+/i).every(id => {
      const license = id.trim();
      return ALLOWED.has(license) || (development && ALLOWED_IN_DEVELOPMENT.has(license));
    }));
}

function npmPackages() {
  const lock = JSON.parse(readFileSync(WEB_LOCKFILE, 'utf8'));
  return Object.entries(lock.packages)
    .filter(([path]) => path !== '')
    .map(([path, info]) => ({
      name: info.name ?? path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length),
      version: info.version,
      license: typeof info.license === 'string' ? info.license : 'desconocida',
      development: Boolean(info.dev || info.devOptional),
    }));
}

function nuspecLicense(nuspec, id) {
  const expression = nuspec.match(/<license\s+type="expression"\s*>([^<]+)<\/license>/i);
  if (expression) {
    return expression[1].trim();
  }
  const reviewed = REVIEWED_NUGET.get(id.toLowerCase());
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
      const license = nuspecPath ? nuspecLicense(readFileSync(nuspecPath, 'utf8'), id) : 'desconocida';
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
const sources = { npm: npmPackages, nuget: nugetPackages };
if (!sources[ecosystem]) {
  console.error('Uso: check-licenses.mjs <nuget|npm> [--markdown]');
  process.exit(2);
}

const packages = sources[ecosystem]();
printSummary(ecosystem, packages);
if (flags.includes('--markdown')) {
  printMarkdown(packages);
}

const rejected = packages.filter(p => !isAllowed(p.license, p.development));
for (const p of rejected) {
  console.log(`::error::${p.name} ${p.version}: licencia "${p.license}" no permitida${p.development ? ' (desarrollo)' : ''}.`);
}
if (rejected.length > 0) {
  console.log('Revisa AGENTS.md (sección 1) y docs/licencias.md antes de añadir o actualizar una dependencia.');
  process.exit(1);
}
console.log(`${ecosystem}: ${packages.length} paquetes con licencias compatibles con Apache 2.0.`);
