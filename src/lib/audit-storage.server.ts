import fs from "fs";
import path from "path";

const BENCHMARK_DIR = path.join(process.cwd(), "src/lib/tests/benchmarks");

export async function saveAuditResult(name: string, data: any) {
  if (!fs.existsSync(BENCHMARK_DIR)) {
    fs.mkdirSync(BENCHMARK_DIR, { recursive: true });
  }
  const filePath = path.join(BENCHMARK_DIR, `${name}.json`);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
  return filePath;
}

export async function listAuditResults() {
  if (!fs.existsSync(BENCHMARK_DIR)) return [];
  return fs.readdirSync(BENCHMARK_DIR).filter(f => f.endsWith(".json"));
}
