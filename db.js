import fs from "node:fs/promises";
import path from "node:path";

const DB_FILE = path.resolve("./data.json");

async function initDB() {
  try {
    await fs.access(DB_FILE);
  } catch {
    await fs.writeFile(
      DB_FILE,
      JSON.stringify({ users: [], chats: [] }, null, 2),
      "utf-8"
    );
  }
}

export async function readDB() {
  await initDB();
  const raw = await fs.readFile(DB_FILE, "utf-8");
  return JSON.parse(raw);
}

export async function writeDB(data) {
  await fs.writeFile(DB_FILE, JSON.stringify(data, null, 2), "utf-8");
}

