const { spawn } = require('node:child_process');

const port = 3000;
const domain = 'https://handprint-reload-ungodly.ngrok-free.dev';
const healthUrl = `http://127.0.0.1:${port}/api/health`;
const tunnelApiUrl = 'http://127.0.0.1:4040/api/tunnels';

async function apiIsHealthy() {
  try {
    const response = await fetch(healthUrl, { signal: AbortSignal.timeout(3000) });
    const body = await response.json();
    return response.ok && body.status === 'ok' && body.database === 'connected';
  } catch {
    return false;
  }
}

async function activeTunnel() {
  try {
    const response = await fetch(tunnelApiUrl, { signal: AbortSignal.timeout(1500) });
    if (!response.ok) return null;
    const body = await response.json();
    return body.tunnels?.find(tunnel => tunnel.public_url === domain) || null;
  } catch {
    return null;
  }
}

function pointsToApi(tunnel) {
  try {
    const address = new URL(tunnel.config.addr);
    return address.protocol === 'http:'
      && ['localhost', '127.0.0.1'].includes(address.hostname)
      && Number(address.port) === port;
  } catch {
    return false;
  }
}

async function main() {
  if (!await apiIsHealthy()) {
    throw new Error(`API is not healthy at ${healthUrl}. Start PostgreSQL and run npm run dev:api first.`);
  }

  const existing = await activeTunnel();
  if (existing) {
    if (!pointsToApi(existing)) {
      throw new Error(`${domain} is already pointed at ${existing.config.addr}; stop that tunnel first.`);
    }
    console.log(`API tunnel is already running: ${domain}`);
    return;
  }

  const command = process.platform === 'win32' ? 'ngrok.exe' : 'ngrok';
  console.log(`Starting ngrok: ${domain} -> localhost:${port}`);
  const child = spawn(command, ['http', String(port), '--url', domain], { stdio: 'inherit' });
  child.once('error', error => {
    console.error(`Could not start ngrok: ${error.message}`);
    process.exitCode = 1;
  });
  child.once('exit', code => {
    process.exitCode = code ?? 0;
  });
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => child.kill());
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
