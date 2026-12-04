// One-click music support on Windows: Ubuntu in WSL -> HeyGen CLI inside it -> a `heygen` command on the Windows PATH -> sign in.
// Safe to run again: each step is skipped when it is already done. Prints one line per step.
import { execSync, spawnSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), sh = c => { try { return execSync(c, { encoding: 'utf16le', stdio: ['ignore', 'pipe', 'pipe'] }).replace(/\0/g, ''); } catch (e) { return String(e.stdout || '') + String(e.stderr || ''); } };
const say = s => console.log(s);
if (process.platform !== 'win32') { say('Not Windows: install HeyGen with  curl -fsSL https://static.heygen.ai/cli/install.sh | bash  then  heygen auth login --oauth'); process.exit(0); }
if (!/Ubuntu/.test(sh('wsl -l -q'))) {
  say('1/4 Installing Ubuntu (WSL)...'); say(sh('wsl --install -d Ubuntu --no-launch'));
  if (!/Ubuntu/.test(sh('wsl -l -q'))) { say('RESTART NEEDED: restart Windows once, then run music setup again.'); process.exit(2); }
}
say('1/4 Ubuntu ready');
const inWsl = c => spawnSync('wsl', ['-d', 'Ubuntu', '-u', 'root', '--', 'bash', '-lc', c], { encoding: 'utf8' });
if (inWsl('test -x /root/.local/bin/heygen').status !== 0) { say('2/4 Installing the HeyGen CLI inside Ubuntu...');
  const r = inWsl('command -v curl >/dev/null || (apt-get update -qq && apt-get install -y -qq curl); curl -fsSL https://static.heygen.ai/cli/install.sh | bash');
  if (r.status !== 0) { say('HeyGen install failed:\n' + r.stdout + r.stderr); process.exit(1); } }
say('2/4 HeyGen CLI ready');
const bin = path.join(process.env.LOCALAPPDATA || os.homedir(), 'mg-studio', 'bin'); fs.mkdirSync(bin, { recursive: true });
fs.copyFileSync(path.join(here, 'heygen-wsl.mjs'), path.join(bin, 'heygen-wsl.mjs'));
fs.writeFileSync(path.join(bin, 'heygen.cmd'), `@node "%~dp0heygen-wsl.mjs" %*\r\n`);
const userPath = sh('powershell -NoProfile -Command "[Environment]::GetEnvironmentVariable(\'Path\',\'User\')"').trim();
if (!userPath.toLowerCase().includes(bin.toLowerCase())) sh(`powershell -NoProfile -Command "[Environment]::SetEnvironmentVariable('Path', [Environment]::GetEnvironmentVariable('Path','User') + ';${bin}', 'User')"`);
say(`3/4 'heygen' command added (${bin})`);
const st = inWsl('/root/.local/bin/heygen auth status'); if (st.status === 0 && !/not (signed|logged)/i.test(st.stdout)) { say('4/4 Signed in. Music works.'); process.exit(0); }
say('4/4 Sign in to HeyGen: a link opens below, approve it in your browser.');
spawnSync('wsl', ['-d', 'Ubuntu', '-u', 'root', '--', 'bash', '-lc', '/root/.local/bin/heygen auth login --oauth'], { stdio: 'inherit' });
