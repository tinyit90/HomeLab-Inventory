// Ein Konto für den Haushalt. Passwort per scrypt, Sitzung per HttpOnly-Cookie.
import crypto from "node:crypto";
import { promisify } from "node:util";
import { UserError } from "./store.js";

const scrypt = promisify(crypto.scrypt);
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
export const SESSION_DAYS = 30;

async function hash(password, salt = crypto.randomBytes(16).toString("hex")) {
  return `${salt}:${(await scrypt(password, salt, 64)).toString("hex")}`;
}
async function matches(password, stored) {
  const again = await hash(password, stored.split(":")[0]);
  return crypto.timingSafeEqual(Buffer.from(again), Buffer.from(stored));
}
const checkNew = (p) => { if (typeof p !== "string" || p.length < 8 || p.length > 200) throw new UserError("Das Passwort braucht mindestens 8 Zeichen."); };

export function createAuth(db) {
  let fails = 0, blockedUntil = 0;
  const account = () => db.get("SELECT * FROM account");
  const open = () => {
    const token = crypto.randomBytes(32).toString("hex");
    db.run("DELETE FROM sessions WHERE expires < ?", Date.now());
    db.run("INSERT INTO sessions (token, expires) VALUES (?, ?)", sha(token), Date.now() + SESSION_DAYS * 864e5);
    return token;
  };
  const verify = async (password) => {
    if (Date.now() < blockedUntil) throw new UserError("Zu viele Versuche. Bitte warte eine Minute.", 429);
    const a = account();
    if (a && typeof password === "string" && password.length <= 200 && (await matches(password, a.hash))) { fails = 0; return; }
    if (++fails >= 8) { blockedUntil = Date.now() + 60000; fails = 0; }
    throw new UserError("Das Passwort stimmt nicht.", 401);
  };
  return {
    account,
    async setup(name, password) {
      checkNew(password);
      const h = await hash(password);
      if (account()) throw new UserError("HausLab ist schon eingerichtet.", 403);
      db.run("INSERT INTO account (id, name, hash) VALUES (1, ?, ?)", String(name || "").trim().slice(0, 80) || "Admin", h);
      return open();
    },
    async login(password) { await verify(password); return open(); },
    async change(oldPassword, password) {
      await verify(oldPassword); checkNew(password);
      db.run("UPDATE account SET hash = ?", await hash(password));
      db.run("DELETE FROM sessions");
      return open();
    },
    valid: (token) => !!token && !!db.get("SELECT 1 FROM sessions WHERE token = ? AND expires > ?", sha(token), Date.now()),
    logout: (token) => db.run("DELETE FROM sessions WHERE token = ?", sha(token || "")),
  };
}
