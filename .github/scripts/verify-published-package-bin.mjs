import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const packageName = '@amirreza4710/megaman-mcp';
const version = process.env.PACKAGE_VERSION ?? '';

if (!/^\d+\.\d+\.\d+$/.test(version)) {
  throw new Error('PACKAGE_VERSION must be a stable semantic version such as 0.2.6');
}

const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const npxCommand = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const packageSpec = `${packageName}@${version}`;
const installRoot = mkdtempSync(join(tmpdir(), 'megaman-bin-smoke-'));
const useWindowsShell = process.platform === 'win32';

function run(label, command, args, options = {}) {
  console.log(`== ${label} ==`);
  const result = spawnSync(command, args, {
    cwd: options.cwd,
    stdio: 'inherit',
    // Windows npm/npx entrypoints are .cmd wrappers and Node can reject
    // direct spawnSync(.cmd, { shell: false }) with EINVAL. All commands and
    // arguments here are fixed or SemVer-validated, so the platform shell is
    // safe for the wrapper dispatch while Linux remains shell-free.
    shell: useWindowsShell,
    windowsHide: true,
  });
  if (result.error) {
    throw new Error(`${label} failed to start: ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(`${label} exited with status ${result.status}`);
  }
}

try {
  run('npm registry metadata', npmCommand, [
    'view',
    packageSpec,
    'version',
    '--registry=https://registry.npmjs.org',
  ]);

  writeFileSync(join(installRoot, 'package.json'), '{"private":true}\n');
  run('install published package in isolated temp project', npmCommand, [
    'install',
    '--ignore-scripts',
    '--no-audit',
    '--no-fund',
    packageSpec,
    '--registry=https://registry.npmjs.org',
  ], { cwd: installRoot });

  run('npx --no-install megaman --help', npxCommand, [
    '--no-install',
    'megaman',
    '--help',
  ], { cwd: installRoot });

  run('npm exec --no megaman --help', npmCommand, [
    'exec',
    '--no',
    '--',
    'megaman',
    '--help',
  ], { cwd: installRoot });

  console.log(`Published package bin smoke test passed for ${packageSpec}`);
} finally {
  rmSync(installRoot, { recursive: true, force: true });
}
