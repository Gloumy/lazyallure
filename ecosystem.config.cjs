// PM2 process definition for the production server.
//   pm2 start ecosystem.config.cjs     first launch
//   pm2 reload lazyallure              zero-downtime reload after a rebuild
//
// Secrets live in .env (gitignored) and are loaded by Node's --env-file flag,
// not hard-coded here. Only non-secret runtime config goes in the env block.
module.exports = {
  apps: [
    {
      name: 'lazyallure',
      // Produced by `pnpm build` (Nitro node-server preset).
      script: '.output/server/index.mjs',
      cwd: __dirname,
      node_args: '--env-file=.env.production',
      exec_mode: 'fork',
      instances: 1,
      autorestart: true,
      max_memory_restart: '500M',
      env: {
        NODE_ENV: 'production',
        HOST: '127.0.0.1',
        PORT: '3003',
      },
    },
  ],
}
