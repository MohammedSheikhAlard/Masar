import type { CookieOptions, Request, RequestHandler, Response } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable, type User } from "@workspace/db";

// Demo login only (no passwords). The signed cookie stops a client from
// editing it to become another user.
const COOKIE = "servis_session";

// SameSite=None + Partitioned so the session also works inside the preview iframe.
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "none",
  partitioned: true,
  signed: true,
  path: "/",
};

export function setSession(res: Response, userId: number): void {
  res.cookie(COOKIE, String(userId), { ...cookieOptions, maxAge: 7 * 24 * 60 * 60 * 1000 });
}

export function clearSession(res: Response): void {
  res.clearCookie(COOKIE, cookieOptions);
}

export async function getSessionUser(req: Request): Promise<User | null> {
  const id = Number(req.signedCookies?.[COOKIE]);
  if (!Number.isInteger(id) || id <= 0) return null;
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  return user ?? null;
}

export function requireRole(role: User["role"]): RequestHandler {
  return async (req, res, next): Promise<void> => {
    const user = await getSessionUser(req);
    if (!user) {
      res.status(401).json({ error: "يجب تسجيل الدخول أولاً" });
      return;
    }
    if (user.role !== role) {
      res.status(403).json({ error: "هذه العملية غير متاحة لدورك" });
      return;
    }
    res.locals.user = user;
    next();
  };
}
