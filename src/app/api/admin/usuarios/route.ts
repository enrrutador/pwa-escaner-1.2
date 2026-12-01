import { NextResponse } from 'next/server';
import { usersKv } from '@/lib/server/users-kv';
import { leerCookieSesion } from '@/lib/server/session';
import { ratelimitAdmin, clientIp, checkRatelimit } from '@/lib/server/ratelimit';
import { crearUsuarioSchema } from '@/lib/server/schemas';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Super-admin: SOLO desde el entorno, sin valor por defecto.
const SUPER_ADMIN = process.env.SUPER_ADMIN_EMAIL?.toLowerCase();

async function authSuperAdmin(req: Request) {
  const payload = await leerCookieSesion(req.headers.get('cookie'));
  if (!payload || !SUPER_ADMIN) return false;
  return payload.correo === SUPER_ADMIN;
}

export async function GET(req: Request) {
  try {
    const ip = clientIp(req);
    const rl = await checkRatelimit(ratelimitAdmin, ip);
    if (!rl.ok) {
      return NextResponse.json({ ok: false, error: 'Rate limit' }, { status: 429 });
    }
    if (!(await authSuperAdmin(req))) {
      return NextResponse.json({ ok: false, error: 'No autorizado' }, { status: 403 });
    }
    const list = await usersKv.listar();
    const safe = list.map((u) => ({
      id: u.id,
      correo: u.correo,
      nombre: u.nombre,
      rol: u.rol,
      activo: u.activo,
      createdAt: u.createdAt,
      deviceId: u.deviceId,
      lastLoginAt: u.lastLoginAt,
      sessionExpiresAt: u.sessionExpiresAt,
      tenantId: u.tenantId,
      telefono: u.telefono,
      notas: u.notas,
      superAdmin: !!SUPER_ADMIN && u.correo === SUPER_ADMIN,
    }));
    return NextResponse.json({ ok: true, usuarios: safe });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ip = clientIp(req);
    const rl = await checkRatelimit(ratelimitAdmin, ip);
    if (!rl.ok) {
      return NextResponse.json({ ok: false, error: 'Rate limit' }, { status: 429 });
    }
    if (!(await authSuperAdmin(req))) {
      return NextResponse.json({ ok: false, error: 'No autorizado' }, { status: 403 });
    }
    const body = await req.json();
    const parsed = crearUsuarioSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || 'Datos invalidos' },
        { status: 400 },
      );
    }
    const { correo, nombre, password, rol, tenantId, telefono, notas } = parsed.data;
    const nuevo = await usersKv.crear({ correo, nombre, password, rol, tenantId, telefono, notas });
    return NextResponse.json({
      ok: true,
      usuario: { id: nuevo.id, correo: nuevo.correo, nombre: nuevo.nombre, rol: nuevo.rol, tenantId: nuevo.tenantId, createdAt: nuevo.createdAt },
    });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}

// DELETE: baja definitiva de un usuario. Body: { correo }
// El DELETE de /api/admin/usuarios/[correo] sigue existiendo y es otra
// operación: desvincular el dispositivo, no borrar la cuenta.
export async function DELETE(req: Request) {
  try {
    const ip = clientIp(req);
    const rl = await checkRatelimit(ratelimitAdmin, ip);
    if (!rl.ok) {
      return NextResponse.json({ ok: false, error: 'Rate limit' }, { status: 429 });
    }
    if (!(await authSuperAdmin(req))) {
      return NextResponse.json({ ok: false, error: 'No autorizado' }, { status: 403 });
    }
    const body = await req.json().catch(() => null);
    const correo = typeof body?.correo === 'string' ? body.correo.trim().toLowerCase() : '';
    if (!correo) {
      return NextResponse.json({ ok: false, error: 'Falta el correo del usuario a eliminar' }, { status: 400 });
    }
    if (SUPER_ADMIN && correo === SUPER_ADMIN) {
      return NextResponse.json({ ok: false, error: 'No podés eliminar tu propia cuenta de super-admin' }, { status: 400 });
    }
    await usersKv.eliminar(correo);
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}

