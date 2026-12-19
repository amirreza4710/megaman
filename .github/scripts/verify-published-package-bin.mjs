import { spawnSync } from 'node:child_process';

const packageName = '@amirreza4710/megaman-mcp';
const version = process.env.PACKAGE_VERSION ?? '';

if (!/^\d+\.\d+\.\d+$/.test(version)) {
  throw new Error('PACKAGE_VERSION must be a stable semantic version such as 0.2.6');
}

const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const npxCommand = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const packageSpec = `${packageName}@${version}`;

function run(label, command, args) {
  console.log(`== ${label} ==`);
  const result = spawnSync(command, args, {
    stdio: 'inherit',
    shell: false,
    windowsHide: true,
  });
  if (result.error) {
    throw new Error(`${label} failed to start: ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(`${label} exited with status ${result.status}`);
  }
}

run('npm registry metadata', npmCommand, [
  'view',
  packageSpec,
  'version',
  '--registry=https://registry.npmjs.org',
]);

run('npx megaman --help', npxCommand, [
  '--yes',
  '--package',
  packageSpec,
  'megaman',
  '--help',
]);

run('npm exec megaman --help', npmCommand, [
  'exec',
  '--yes',
  '--package',
  packageSpec,
  '--',
  'megaman',
  '--help',
]);

console.log(`Published package bin smoke test passed for ${packageSpec}`);
