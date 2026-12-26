import { spawn } from 'node:child_process';
import process from 'node:process';

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

let shuttingDown = false;
const children = new Set();

function startService(name, args) {
  const child = spawn(npmCmd, args, {
    stdio: ['ignore', 'inherit', 'inherit'],
    shell: isWin,
    env: process.env,
  });
  children.add(child);

  child.on('exit', (code, signal) => {
    children.delete(child);
    if (shuttingDown) return;
    console.warn(`[dev-all] ${name} exited (code=${code ?? 'null'}, signal=${signal ?? 'none'}) — restarting in 1.5s...`);
    setTimeout(() => {
      if (!shuttingDown) startService(name, args);
    }, 1500);
  });

  return child;
}

async function waitForBackend(timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline && !shuttingDown) {
    try {
      const res = await fetch('http://127.0.0.1:4000/api/health');
      if (res.ok) return true;
    } catch {
      // keep polling until ready
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

const shutdown = () => {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    try {
      child.kill('SIGTERM');
    } catch {
      // ignore
    }
  }
  setTimeout(() => process.exit(0), 300);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

console.log('[dev-all] Starting Backend API (http://127.0.0.1:4000)...');
startService('backend', ['run', 'dev:be']);

const ready = await waitForBackend();
if (ready) {
  console.log('[dev-all] Backend healthy! Starting Frontend Vite (http://localhost:5173)...');
} else {
  console.warn('[dev-all] Backend health check timed out; starting Frontend anyway...');
}
startService('frontend', ['run', 'dev:fe']);
