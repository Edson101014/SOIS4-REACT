function readPort(name: string, fallback: number) {
  const value = Number(process.env[name] ?? fallback);

  if (!Number.isInteger(value) || value < 1 || value > 65535) {
    throw new Error(name + ' must be an integer between 1 and 65535.');
  }

  return value;
}

export const config = {
  host: process.env.HOST ?? '127.0.0.1',
  port: readPort('PORT', 3000),
  secureAuthCookie: process.env.AUTH_COOKIE_SECURE !== 'false',
  database: {
    host: process.env.DB_HOST ?? '127.0.0.1',
    port: readPort('DB_PORT', 3306),
    database: process.env.DB_NAME ?? 'sois4_react',
    user: process.env.DB_USER ?? 'sois4_app',
    password: process.env.DB_PASSWORD ?? '',
  },
};
