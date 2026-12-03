const { spawn, execSync } = require('child_process');
const path = require('path');
const http = require('http');

const rootDir = path.resolve(__dirname, '..');
const mlDir = path.join(rootDir, 'ml_service');

console.log('====================================================');
console.log('  FreshInk: Starting Backend & ML Microservice');
console.log('====================================================\n');

// Clear any stale processes holding port 5000 or 5001 before starting
function freePort(port) {
  try {
    if (process.platform === 'win32') {
      const output = execSync(`netstat -ano | findstr :${port}`, {
        encoding: 'utf8',
        stdio: ['pipe', 'pipe', 'ignore'],
      });
      const lines = output.trim().split('\n');
      const pids = new Set();
      for (const line of lines) {
        const parts = line.trim().split(/\s+/);
        const pid = parts[parts.length - 1];
        if (pid && !isNaN(pid) && Number(pid) > 0 && Number(pid) !== process.pid) {
          pids.add(pid);
        }
      }
      for (const pid of pids) {
        try {
          execSync(`taskkill /F /PID ${pid}`, { stdio: 'ignore' });
          console.log(`[Startup] Freed port ${port} by terminating stale PID ${pid}`);
        } catch (_) {}
      }
    }
  } catch (_) {
    // Port is already free
  }
}

console.log('[Startup] Checking and releasing ports 5000 and 5001...');
freePort(5000);
freePort(5001);

let mlProcess = null;
let expressProcess = null;

// 1. Spawn FastAPI ML Service on port 5001
const pythonCmd = process.platform === 'win32' ? 'python' : 'python3';
console.log(`\n[Startup] Spawning Python ML Service (${pythonCmd} main.py on port 5001)...`);

mlProcess = spawn(pythonCmd, ['main.py'], {
  cwd: mlDir,
  stdio: ['inherit', 'pipe', 'pipe'],
  env: { ...process.env, PYTHONUNBUFFERED: '1' },
});

mlProcess.stdout.on('data', (data) => {
  const line = data.toString().trim();
  if (line) console.log(`[ML Service] ${line}`);
});

mlProcess.stderr.on('data', (data) => {
  const line = data.toString().trim();
  if (line) console.warn(`[ML Service] ${line}`);
});

mlProcess.on('exit', (code, signal) => {
  console.log(`[ML Service] Exited with code ${code} / signal ${signal}`);
  if (code !== 0 && code !== null) {
    cleanShutdown();
  }
});

// Helper to wait for ML service health check
function waitForMLService(maxAttempts = 30, interval = 500) {
  let attempts = 0;
  return new Promise((resolve) => {
    const timer = setInterval(() => {
      attempts++;
      http.get('http://127.0.0.1:5001/health', (res) => {
        if (res.statusCode === 200) {
          clearInterval(timer);
          console.log('\n[Startup] ML Service is HEALTHY on http://localhost:5001/health!\n');
          resolve(true);
        }
      }).on('error', () => {
        if (attempts >= maxAttempts) {
          clearInterval(timer);
          console.warn('\n[Startup] Warning: ML Service did not respond within timeout, starting Express server anyway...\n');
          resolve(false);
        }
      });
    }, interval);
  });
}

// 2. Spawn Express Server
async function startExpress() {
  await waitForMLService();

  console.log('[Startup] Starting FreshInk Express API Server (node server.js on port 5000)...');
  expressProcess = spawn('node', ['server.js'], {
    cwd: rootDir,
    stdio: 'inherit',
  });

  expressProcess.on('exit', (code, signal) => {
    console.log(`[Express] Exited with code ${code} / signal ${signal}`);
    cleanShutdown();
  });
}

function cleanShutdown() {
  console.log('\n[Shutdown] Terminating processes cleanly...');
  try {
    if (mlProcess && !mlProcess.killed) {
      if (process.platform === 'win32') {
        execSync(`taskkill /pid ${mlProcess.pid} /f /t`, { stdio: 'ignore' });
      } else {
        mlProcess.kill('SIGTERM');
      }
    }
  } catch (_) {}

  try {
    if (expressProcess && !expressProcess.killed) {
      if (process.platform === 'win32') {
        execSync(`taskkill /pid ${expressProcess.pid} /f /t`, { stdio: 'ignore' });
      } else {
        expressProcess.kill('SIGTERM');
      }
    }
  } catch (_) {}

  process.exit(0);
}

process.on('SIGINT', cleanShutdown);
process.on('SIGTERM', cleanShutdown);

startExpress();
