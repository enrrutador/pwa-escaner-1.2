import { NextResponse } from 'next/server';
import { usersKv } from '@/lib/server/users-kv';
import { tenantsKv } from '@/lib/server/tenants-kv';
import { crearCookieSesion } from '@/lib/server/session';
import { ratelimitLogin, clientIp, checkRatelimit } from '@/lib/server/ratelimit';
import { loginSchema } from '@/lib/server/schemas';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Super-admin: SOLO desde el entorno, sin valor por defecto.
// Si SUPER_ADMIN_EMAIL no está definida, no hay super-admin (nadie pasa).
const SUPER_ADMIN = process.env.SUPER_ADMIN_EMAIL?.toLowerCase();

export async function POST(req: Request) {
  try {
    const ip = clientIp(req);
    const rl = await checkRatelimit(ratelimitLogin, ip);
    if (!rl.ok) {
      return NextResponse.json(
        { ok: false, error: 'Demasiados intentos. Esperá un minuto.' },
        { status: 429 },
      );
    }
    const body = await req.json();
    // Ingreso de super-admin (pantalla /admin/login): el cliente NO manda
    // correo, manda { superAdmin: true, password, deviceId }. El correo
    // del super-admin sale solo de SUPER_ADMIN_EMAIL; sin esa variable
    // no hay super-admin configurado y se responde error 500.
    let datosLogin: unknown = body;
    if (body?.superAdmin === true) {
      if (!SUPER_ADMIN) {
        return NextResponse.json(
          { ok: false, error: 'Super-admin no configurado' },
          { status: 500 },
        );
      }
      datosLogin = { correo: SUPER_ADMIN, password: body.password, deviceId: body.deviceId };
    }
    const parsed = loginSchema.safeParse(datosLogin);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || 'Datos invalidos' },
        { status: 400 },
      );
    }
    const { correo, password, deviceId } = parsed.data;
    const esSuperAdmin = !!SUPER_ADMIN && correo === SUPER_ADMIN;

    const res = await usersKv.verificarPassword(correo, password, deviceId, esSuperAdmin);
    if (!res.ok || !res.usuario) {
      return NextResponse.json({ ok: false, error: res.error }, { status: 401 });
    }

    if (!esSuperAdmin && res.usuario.tenantId) {
      const tenant = await tenantsKv.obtener(res.usuario.tenantId);
      if (!tenant || !tenant.activo) {
        return NextResponse.json(
          { ok: false, error: 'Tu cuenta de cliente está inactiva. Contactá al administrador.' },
          { status: 403 },
        );
      }
      if (tenant.vencimiento && tenant.vencimiento < Date.now()) {
        return NextResponse.json(
          { ok: false, error: `Tu suscripción venció el ${new Date(tenant.vencimiento).toLocaleDateString('es-AR')}. Contactá al administrador.` },
          { status: 403 },
        );
      }
    }

    if (esSuperAdmin) {
      await usersKv.limpiarDispositivo(correo);
    }
    const sesion = await usersKv.iniciarSesion(correo, deviceId);

    const cookie = await crearCookieSesion({
      correo,
      deviceId,
      rol: sesion.usuario.rol,
      exp: sesion.expiraEn,
    });

    const res2 = NextResponse.json({
      ok: true,
      usuario: {
        id: sesion.usuario.id,
        correo: sesion.usuario.correo,
        nombre: sesion.usuario.nombre,
        rol: sesion.usuario.rol,
        activo: sesion.usuario.activo,
        createdAt: sesion.usuario.createdAt,
        lastLoginAt: sesion.usuario.lastLoginAt,
        sessionExpiresAt: sesion.usuario.sessionExpiresAt,
        superAdmin: !!SUPER_ADMIN && sesion.usuario.correo === SUPER_ADMIN,
        tenantId: sesion.usuario.tenantId,
      },
    });
    res2.headers.set('Set-Cookie', cookie);
    return res2;
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}

