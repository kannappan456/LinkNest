const DEVELOPMENT_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

function parseConfiguredOrigins(value = '') {
  return String(value)
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export function createCorsOptions(env = process.env) {
  const isProduction = env.NODE_ENV === 'production';
  const parsedOrigins = parseConfiguredOrigins(env.CLIENT_URL);
  const configuredOrigins = isProduction
    ? parsedOrigins.filter((origin) => !DEVELOPMENT_ORIGINS.includes(origin))
    : parsedOrigins;
  const developmentOrigins = isProduction ? [] : DEVELOPMENT_ORIGINS;
  const allowedOrigins = new Set([...configuredOrigins, ...developmentOrigins]);

  return {
    origin(origin, callback) {
      const normalizedOrigin = origin?.replace(/\/+$/, '');
      if (!origin || allowedOrigins.has(normalizedOrigin)) {
        return callback(null, true);
      }
      const error = new Error('Not allowed by CORS policy');
      error.statusCode = 403;
      return callback(error);
    },
    credentials: true,
    methods: 'GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS',
  };
}