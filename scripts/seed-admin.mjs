#!/usr/bin/env node
import { Redis } from '@upstash/redis';

const url = process.env.KV_REST_API_URL;
const token = process.env.KV_REST_API_TOKEN;

if (!url || !token) {
  console.error('ERROR: Set KV_REST_API_URL and KV_REST_API_TOKEN');
  console.error('  source <(grep = .env.local | sed "s/=/=/" )');
  process.exit(1);
}

// El correo del administrador principal sale SOLO del entorno
// (SUPER_ADMIN_EMAIL, la misma variable que usa la app). Sin default.
const correo = process.env.SUPER_ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;

if (!correo) {
  console.error('ERROR: Set SUPER_ADMIN_EMAIL (correo del administrador principal)');
  process.exit(1);
}

if (!password) {
  console.error('ERROR: Set ADMIN_PASSWORD');
  process.exit(1);
}

const bcrypt = (await import('bcryptjs')).default;
const redis = new Redis({ url, token });
const key = `user:${correo.toLowerCase()}`;
const INDEX_KEY = 'index:users';

const exists = await redis.get(key);
if (exists) {
  console.log(`Admin ${correo} ya existe.`);
  process.exit(0);
}

const salt = await bcrypt.genSalt(12);
const passwordHash = await bcrypt.hash(password, salt);

const user = {
  id: crypto.randomUUID(),
  correo: correo.toLowerCase(),
  nombre: process.env.ADMIN_NAME || 'Administrador',
  passwordHash,
  rol: 'admin',
  activo: true,
  createdAt: Date.now(),
};

await redis.set(key, user);
await redis.sadd(INDEX_KEY, correo.toLowerCase());
console.log(`Admin ${correo} creado.`);
