// Bridge: lets Windows programs (HyperFrames media-use, MG Studio jobs) call the HeyGen CLI, which only ships for Linux/macOS.
// Runs `heygen` inside WSL Ubuntu and turns Windows paths in the arguments (D:\x\y.mp3) into WSL paths (/mnt/d/x/y.mp3).
import { spawnSync } from 'node:child_process';
export const toWsl = a => a.replace(/^([A-Za-z]):[\\/]/, (_, d) => `/mnt/${d.toLowerCase()}/`).replace(/\\/g, '/');
export const mapArg = a => /^[A-Za-z]:[\\/]/.test(a) ? toWsl(a) : a.replace(/=([A-Za-z]:[\\/].*)$/, (_, p) => '=' + toWsl(p));
if (process.argv[1] && process.argv[1].endsWith('heygen-wsl.mjs')) {
  const args = process.argv.slice(2).map(mapArg);
  const r = spawnSync('wsl', ['-d', 'Ubuntu', '-u', 'root', '--cd', process.cwd(), '--', 'bash', '-lc', '"/root/.local/bin/heygen" "$@"', 'heygen', ...args], { stdio: 'inherit' });
  process.exit(r.status ?? 1);
}
