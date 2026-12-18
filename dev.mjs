import { spawn } from 'node:child_process';

function start(name, cwd) {
  const proc = spawn('npm', ['run', 'dev'], {
    cwd,
    shell: true,
    stdio: 'inherit',
  });
  proc.on('exit', (code) => {
    console.log(`[${name}] exited with code ${code}`);
  });
  return proc;
}

const backend = start('backend', './backend');
const frontend = start('frontend', './frontend');

process.on('SIGINT', () => {
  backend.kill('SIGINT');
  frontend.kill('SIGINT');
  process.exit(0);
});
