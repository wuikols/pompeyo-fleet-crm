import { SignJWT, jwtVerify } from "jose";

const SECRET_RAW = process.env.JWT_SECRET || "";
const EXPIRES_IN = process.env.JWT_EXPIRES_IN || "8h";

function getSecret(): Uint8Array {
  return new TextEncoder().encode(SECRET_RAW);
}

export interface JwtPayload {
  id: string;
  email: string;
  role: string;
  /** Epoch ms del login original — se conserva al renovar el token (tope absoluto de sesión) */
  loginAt?: number;
  iat?: number;
  exp?: number;
}

export async function signToken(payload: Omit<JwtPayload, "iat" | "exp">): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(EXPIRES_IN)
    .sign(getSecret());
}

export async function verifyToken(token: string): Promise<JwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    return payload as unknown as JwtPayload;
  } catch {
    return null;
  }
}
