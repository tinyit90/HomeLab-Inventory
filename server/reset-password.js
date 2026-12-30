// Entfernt nur das Konto. Alle Einträge und Dateien bleiben erhalten.
import path from "node:path";
import { openDb } from "./db.js";

const db = openDb(path.resolve(process.env.DATA_DIR || "data"));
db.run("DELETE FROM sessions");
db.run("DELETE FROM account");
db.close();
console.log("Passwort entfernt. Öffne HausLab jetzt im Browser und lege ein neues fest.");
