import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Each test file gets its own throwaway SQLite database.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "careerflow-test-"));
process.env.DB_PATH = path.join(dir, "test.db");
process.env.SESSION_SECRET = "test-secret";
delete process.env.RECRUITER_PASSWORD;
