module.exports = {
  apps: [
    {
      name: 'lcaptech-portal',
      script: 'server/dist/server/src/index.js',
      cwd: '/var/www/lcaptech',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '750M',
      env_production: {
        NODE_ENV: 'production',
        PORT: 4000,
      },
      error_file: '/var/log/lcaptech/error.log',
      out_file: '/var/log/lcaptech/out.log',
      merge_logs: true,
      time: true,
    },
  ],
};
