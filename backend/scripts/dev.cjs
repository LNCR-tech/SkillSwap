const net = require('node:net');
const path = require('node:path');
const { spawn } = require('node:child_process');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3000);
const projectRoot = path.join(__dirname, '..', '..');
const frontendRoot = path.join(projectRoot, 'frontend');
const viteEntry = path.join(projectRoot, 'node_modules', 'vite', 'bin', 'vite.js');

function isPortOpen(targetHost, targetPort) {
  return new Promise(resolve => {
    const socket = net.createConnection({ host: targetHost, port: targetPort });
    socket.setTimeout(400);
    socket.once('connect', () => { socket.destroy(); resolve(true); });
    socket.once('timeout', () => { socket.destroy(); resolve(false); });
    socket.once('error', () => resolve(false));
  });
}

async function waitForApi(apiChild) {
  for (let i = 0; i < 40; i += 1) {
    if (apiChild.exitCode !== null) {
      throw new Error(`API server exited early with code ${apiChild.exitCode}`);
    }
    if (await isPortOpen(host === '0.0.0.0' ? '127.0.0.1' : host, port)) return;
    await new Promise(resolve => setTimeout(resolve, 150));
  }
  throw new Error(`Timed out waiting for API on ${host}:${port}`);
}

async function main() {
  const children = [];
  let shuttingDown = false;

  const shutdown = (code = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    for (const child of children) {
      if (child.exitCode === null) child.kill();
    }
    process.exit(code);
  };

  process.on('SIGINT', () => shutdown(0));
  process.on('SIGTERM', () => shutdown(0));

  const apiRunning = await isPortOpen(host === '0.0.0.0' ? '127.0.0.1' : host, port);
  if (apiRunning) {
    console.log(`SkillSwap API already running at http://${host}:${port}`);
  } else {
    const apiChild = spawn(process.execPath, [path.join(__dirname, '..', 'src', 'index.cjs')], { stdio: 'inherit' });
    children.push(apiChild);
    apiChild.on('exit', code => {
      if (!shuttingDown) shutdown(code ?? 1);
    });
    await waitForApi(apiChild);
  }

  const extraArgs = process.argv.slice(2);
  const viteArgs = [viteEntry, ...extraArgs];
  const viteChild = spawn(process.execPath, viteArgs, { stdio: 'inherit', cwd: frontendRoot });
  children.push(viteChild);
  viteChild.on('exit', code => {
    if (!shuttingDown) shutdown(code ?? 0);
  });
}

main().catch(error => {
  console.error(error.message);
  process.exit(1);
});
