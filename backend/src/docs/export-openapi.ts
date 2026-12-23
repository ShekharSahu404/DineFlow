import fs from "node:fs";
import path from "node:path";
import { openApiSpec } from "./openapi";

const outPath = path.resolve(__dirname, "../../openapi.json");
fs.writeFileSync(outPath, JSON.stringify(openApiSpec, null, 2) + "\n", "utf8");
console.log(`Exported OpenAPI spec to ${outPath}`);
