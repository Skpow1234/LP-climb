const packages = [
  "types",
  "core",
  "themes",
  "github-contrib",
  "svg-creator",
  "api",
  "action",
  "demo"
];

for (const name of packages) {
  const proc = Bun.spawnSync(["bun", "run", "build"], {
    cwd: `packages/${name}`,
    stdout: "inherit",
    stderr: "inherit"
  });
  if (proc.exitCode !== 0) process.exit(proc.exitCode ?? 1);
}
