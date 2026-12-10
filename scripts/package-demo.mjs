// Compila Angular y luego Spring Boot (con pruebas). El JAR queda en target/ con la web incluida.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const proyecto = fileURLToPath(new URL('../', import.meta.url));
const frontend = join(proyecto, 'frontend');
const windows = process.platform === 'win32';
const cmdExe = windows && process.env.ComSpec && existsSync(process.env.ComSpec)
  ? process.env.ComSpec
  : join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'cmd.exe');

function ejecutar(comando, argumentos, carpeta = proyecto) {
  const opciones = { cwd: carpeta, stdio: 'inherit' };
  // npm y mvn son archivos .cmd en Windows; los argumentos de abajo son fijos.
  const resultado = windows
    ? spawnSync(cmdExe, ['/d', '/s', '/c', [comando, ...argumentos].join(' ')], opciones)
    : spawnSync(comando, argumentos, opciones);
  if (resultado.error) throw resultado.error;
  if (resultado.status !== 0) process.exit(resultado.status ?? 1);
}

ejecutar('npm', ['ci', '--prefer-offline', '--no-audit', '--no-fund'], frontend);
ejecutar('npm', ['run', 'build'], frontend);
if (!existsSync(join(frontend, 'dist', 'panda-bobba', 'browser', 'index.html'))) {
  throw new Error('La compilación de Angular no generó frontend/dist/panda-bobba/browser/index.html.');
}
// pom.xml copia frontend/dist/panda-bobba/browser a static/ dentro del JAR.
ejecutar('mvn', ['-B', 'clean', 'package']);
