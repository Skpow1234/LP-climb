const packages = ["core", "svg-creator", "api", "action", "demo"];

for (const name of packages) {
  const proc = Bun.spawnSync(["bun", "run", "test"], {
    cwd: `packages/${name}`,
    stdout: "inherit",
    stderr: "inherit"
  });
  if (proc.exitCode !== 0) process.exit(proc.exitCode ?? 1);
}
