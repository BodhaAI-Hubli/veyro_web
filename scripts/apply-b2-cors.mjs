import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import dotenv from "dotenv";

export const VALID_ENVS = ["dev", "prod"];
export const VALID_BUCKET_TARGETS = ["private", "public"];
export const REQUIRED_S3_OPERATIONS = ["s3_put", "s3_get", "s3_head"];
export const ALLOWED_B2_CORS_OPERATIONS = new Set([
  "s3_put",
  "s3_get",
  "s3_head",
  "s3_post",
  "s3_delete",
  "b2_download_file_by_name",
  "b2_download_file_by_id",
  "b2_upload_file",
  "b2_upload_part",
  "share_files",
]);
export const PROD_PLACEHOLDER_ORIGIN = "REPLACE-WITH-PRODUCTION-DOMAIN";

/**
 * Parse CLI arguments:
 * - `--show` -> read-only bucket rule inspection
 * - `--bucket <private|public>` -> choose private video bucket (default) or public channel-image bucket
 * - `<dev|prod>` (default mode = `plan`, or `apply` when `--apply` is passed)
 */
export function parseCliArgs(argv) {
  let env = null;
  let show = false;
  let apply = false;
  let bucketTarget = "private";

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--show" || arg === "show") {
      show = true;
      continue;
    }
    if (arg === "--apply") {
      apply = true;
      continue;
    }
    if (arg === "--plan") {
      apply = false;
      continue;
    }
    if (arg === "--bucket") {
      const next = argv[i + 1];
      if (!next || !VALID_BUCKET_TARGETS.includes(next)) {
        throw new Error(
          `Invalid --bucket value "${next ?? ""}". Expected "private" or "public".`,
        );
      }
      bucketTarget = next;
      i += 1;
      continue;
    }
    if (arg.startsWith("--bucket=")) {
      const val = arg.slice("--bucket=".length);
      if (!VALID_BUCKET_TARGETS.includes(val)) {
        throw new Error(
          `Invalid --bucket value "${val}". Expected "private" or "public".`,
        );
      }
      bucketTarget = val;
      continue;
    }
    if (VALID_ENVS.includes(arg)) {
      if (env && env !== arg) {
        throw new Error(`Conflicting environment arguments: ${env}, ${arg}`);
      }
      env = arg;
      continue;
    }
    throw new Error(
      `Unknown argument "${arg}". Usage: node scripts/apply-b2-cors.mjs [--show | <dev|prod> [--apply]] [--bucket private|public]`,
    );
  }

  if (show && apply) {
    throw new Error("--show and --apply cannot be combined.");
  }

  if (show) {
    return bucketTarget === "private"
      ? { mode: "show", env: env ?? "dev" }
      : { mode: "show", env: env ?? "dev", bucketTarget };
  }

  if (!env) {
    throw new Error(
      "Missing environment argument. Specify 'dev' or 'prod', or pass '--show'.",
    );
  }

  return bucketTarget === "private"
    ? { mode: apply ? "apply" : "plan", env }
    : { mode: apply ? "apply" : "plan", env, bucketTarget };
}

/**
 * Validate a CORS origin string:
 * Must be scheme + host + optional port with no trailing slash, path, query, fragment, or credentials.
 * Wildcard `*` is strictly forbidden in prod (and malformed here).
 */
export function validateOrigin(origin, env, options = {}) {
  const { allowPlaceholder = false } = options;

  if (typeof origin !== "string" || origin.length === 0) {
    return "Origin must be a non-empty string.";
  }

  if (origin.trim() !== origin) {
    return `Origin "${origin}" must not contain leading or trailing whitespace.`;
  }

  if (origin === "*" || origin.includes("*")) {
    if (env === "prod") {
      return `Wildcard origin "${origin}" is forbidden in prod.`;
    }
    return `Origin "${origin}" must be an explicit scheme + host (+ optional port), not a wildcard.`;
  }

  if (origin.includes(PROD_PLACEHOLDER_ORIGIN)) {
    if (!allowPlaceholder) {
      return `Placeholder origin "${origin}" must be replaced with the real production domain before applying.`;
    }
  }

  let parsed;
  try {
    parsed = new URL(origin);
  } catch {
    return `Origin "${origin}" is not a valid URL.`;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return `Origin "${origin}" must use http:// or https://.`;
  }

  if (parsed.username || parsed.password) {
    return `Origin "${origin}" must not contain credentials.`;
  }

  if (
    origin.endsWith("/") ||
    parsed.pathname !== "/" ||
    parsed.search !== "" ||
    parsed.hash !== "" ||
    parsed.origin.toLowerCase() !== origin.toLowerCase()
  ) {
    return `Origin "${origin}" must contain only scheme, host, and optional port (no trailing slash, path, query, or hash).`;
  }

  return null;
}

/**
 * Validate an array of Backblaze B2 native corsRules objects.
 * Throws a descriptive Error if any rule fails validation.
 */
export function validateCorsRules(rules, env, options = {}) {
  const { allowPlaceholder = false } = options;
  const errors = [];
  const warnings = [];

  if (!VALID_ENVS.includes(env)) {
    throw new Error(`Invalid environment "${env}". Expected "dev" or "prod".`);
  }

  if (!Array.isArray(rules) || rules.length === 0) {
    throw new Error("CORS config must be a non-empty JSON array of rules.");
  }

  if (rules.length > 100) {
    throw new Error("Backblaze B2 supports at most 100 CORS rules per bucket.");
  }

  const seenNames = new Set();

  rules.forEach((rule, index) => {
    const label = `Rule[${index}]`;
    if (!rule || typeof rule !== "object" || Array.isArray(rule)) {
      errors.push(`${label} must be a JSON object.`);
      return;
    }

    if (
      typeof rule.corsRuleName !== "string" ||
      rule.corsRuleName.trim().length === 0 ||
      rule.corsRuleName.length > 50
    ) {
      errors.push(
        `${label}.corsRuleName must be a non-empty string up to 50 characters.`,
      );
    } else if (seenNames.has(rule.corsRuleName)) {
      errors.push(`${label}.corsRuleName "${rule.corsRuleName}" is duplicated.`);
    } else {
      seenNames.add(rule.corsRuleName);
    }

    if (!Array.isArray(rule.allowedOrigins) || rule.allowedOrigins.length === 0) {
      errors.push(`${label}.allowedOrigins must be a non-empty array.`);
    } else {
      for (const origin of rule.allowedOrigins) {
        if (
          typeof origin === "string" &&
          origin.includes(PROD_PLACEHOLDER_ORIGIN) &&
          allowPlaceholder
        ) {
          warnings.push(
            `${label} still uses placeholder origin "${origin}". Applying prod will be blocked until replaced.`,
          );
        }
        const originError = validateOrigin(origin, env, { allowPlaceholder });
        if (originError) {
          errors.push(`${label}: ${originError}`);
        }
      }
    }

    if (
      !Array.isArray(rule.allowedOperations) ||
      rule.allowedOperations.length === 0
    ) {
      errors.push(`${label}.allowedOperations must be a non-empty array.`);
    } else {
      for (const op of rule.allowedOperations) {
        if (typeof op !== "string" || !ALLOWED_B2_CORS_OPERATIONS.has(op)) {
          errors.push(`${label}: unsupported allowedOperation "${op}".`);
        }
      }
      for (const requiredOp of REQUIRED_S3_OPERATIONS) {
        if (!rule.allowedOperations.includes(requiredOp)) {
          errors.push(
            `${label}.allowedOperations must include "${requiredOp}" for browser S3 presigned uploads.`,
          );
        }
      }
    }

    if (!Array.isArray(rule.allowedHeaders) || rule.allowedHeaders.length === 0) {
      errors.push(`${label}.allowedHeaders must be a non-empty array.`);
    }

    if (!Array.isArray(rule.exposeHeaders)) {
      errors.push(`${label}.exposeHeaders must be an array.`);
    } else if (
      !rule.exposeHeaders.some(
        (header) => typeof header === "string" && header.toLowerCase() === "etag",
      )
    ) {
      errors.push(
        `${label}.exposeHeaders must include "ETag" so multipart chunk uploads succeed.`,
      );
    }

    if (
      typeof rule.maxAgeSeconds !== "number" ||
      !Number.isInteger(rule.maxAgeSeconds) ||
      rule.maxAgeSeconds < 0 ||
      rule.maxAgeSeconds > 86400
    ) {
      errors.push(
        `${label}.maxAgeSeconds must be an integer between 0 and 86400.`,
      );
    }
  });

  if (errors.length > 0) {
    throw new Error(`CORS config validation failed:\n- ${errors.join("\n- ")}`);
  }

  return { valid: true, warnings };
}

/**
 * Compare current bucket corsRules against desired corsRules deterministically.
 */
export function diffCorsRules(currentRules, desiredRules) {
  const current = Array.isArray(currentRules) ? currentRules : [];
  const desired = Array.isArray(desiredRules) ? desiredRules : [];
  const hasChanges = JSON.stringify(current) !== JSON.stringify(desired);
  return { hasChanges, current, desired };
}

function loadEnvSilently(cwd = process.cwd()) {
  for (const filename of [".env.local", ".env"]) {
    const filePath = path.join(cwd, filename);
    if (fs.existsSync(filePath)) {
      dotenv.config({ path: filePath, quiet: true });
    }
  }
}

function getB2Credentials(env, bucketTarget = "private") {
  const keyId = process.env.B2_CORS_KEY_ID || process.env.B2_KEY_ID || "";
  const applicationKey =
    process.env.B2_CORS_APPLICATION_KEY || process.env.B2_APPLICATION_KEY || "";

  const bucketName =
    bucketTarget === "public"
      ? env === "prod"
        ? process.env.B2_PUBLIC_BUCKET_NAME_PROD ||
          process.env.B2_PUBLIC_BUCKET_NAME ||
          ""
        : process.env.B2_PUBLIC_BUCKET_NAME_DEV ||
          process.env.B2_PUBLIC_BUCKET_NAME ||
          ""
      : env === "prod"
        ? process.env.B2_BUCKET_NAME_PROD || process.env.B2_BUCKET_NAME || ""
        : process.env.B2_BUCKET_NAME_DEV || process.env.B2_BUCKET_NAME || "";

  if (!keyId || !applicationKey || !bucketName) {
    const varHint =
      bucketTarget === "public"
        ? "B2_PUBLIC_BUCKET_NAME (or B2_PUBLIC_BUCKET_NAME_PROD for prod)"
        : "B2_BUCKET_NAME (or B2_BUCKET_NAME_PROD for prod)";
    throw new Error(
      `Missing B2 environment variables. Set ${varHint} and B2_CORS_KEY_ID / B2_CORS_APPLICATION_KEY (or B2_KEY_ID / B2_APPLICATION_KEY).`,
    );
  }

  return { keyId, applicationKey, bucketName };
}

async function authorizeB2Account(keyId, applicationKey) {
  const basicToken = Buffer.from(`${keyId}:${applicationKey}`).toString(
    "base64",
  );
  const response = await fetch(
    "https://api.backblazeb2.com/b2api/v3/b2_authorize_account",
    {
      method: "GET",
      headers: {
        Authorization: `Basic ${basicToken}`,
      },
    },
  );

  const payload = await response.json().catch(() => null);

  if (!response.ok || !payload) {
    const statusText = payload?.code || `HTTP ${response.status}`;
    throw new Error(
      `Backblaze B2 authorization failed (${statusText}). Check B2 credentials in environment variables.`,
    );
  }

  return {
    accountId: payload.accountId,
    apiUrl: payload.apiInfo?.storageApi?.apiUrl,
    authorizationToken: payload.authorizationToken,
    capabilities: payload.apiInfo?.storageApi?.capabilities ?? [],
  };
}

async function fetchB2Bucket(authInfo, bucketName) {
  const response = await fetch(
    `${authInfo.apiUrl}/b2api/v3/b2_list_buckets`,
    {
      method: "POST",
      headers: {
        Authorization: authInfo.authorizationToken,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        accountId: authInfo.accountId,
        bucketName,
      }),
    },
  );

  const payload = await response.json().catch(() => null);

  if (!response.ok || !payload) {
    const code = payload?.code || `HTTP ${response.status}`;
    throw new Error(
      `Failed to read B2 bucket "${bucketName}" (${code}). Ensure your B2 key has the "listBuckets" capability.`,
    );
  }

  const bucket = (payload.buckets ?? []).find(
    (item) => item.bucketName === bucketName,
  );

  if (!bucket) {
    throw new Error(`B2 bucket "${bucketName}" was not found or not accessible to this key.`);
  }

  return {
    bucketId: bucket.bucketId,
    bucketName: bucket.bucketName,
    bucketType: bucket.bucketType,
    revision: bucket.revision,
    corsRules: Array.isArray(bucket.corsRules) ? bucket.corsRules : [],
  };
}

async function updateB2BucketCors(authInfo, bucket, desiredRules) {
  const response = await fetch(
    `${authInfo.apiUrl}/b2api/v3/b2_update_bucket`,
    {
      method: "POST",
      headers: {
        Authorization: authInfo.authorizationToken,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        accountId: authInfo.accountId,
        bucketId: bucket.bucketId,
        corsRules: desiredRules,
        ifRevisionIs: bucket.revision,
      }),
    },
  );

  const payload = await response.json().catch(() => null);

  if (!response.ok || !payload) {
    const code = payload?.code || `HTTP ${response.status}`;
    throw new Error(
      `Failed to update B2 bucket "${bucket.bucketName}" (${code}). Ensure your B2 key has the "writeBuckets" capability.`,
    );
  }

  return {
    bucketName: payload.bucketName,
    revision: payload.revision,
    corsRules: Array.isArray(payload.corsRules) ? payload.corsRules : [],
  };
}

function readCorsConfigFile(env, cwd = process.cwd(), bucketTarget = "private") {
  const candidates =
    bucketTarget === "public"
      ? [`b2-cors.public.${env}.json`, `b2-cors.${env}.json`]
      : [`b2-cors.${env}.json`];

  for (const filename of candidates) {
    const filePath = path.join(cwd, "infra", filename);
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, "utf8");
      return JSON.parse(raw);
    }
  }

  throw new Error(
    `CORS config file not found: infra/${candidates[0]}`,
  );
}

async function runCli() {
  const parsed = parseCliArgs(process.argv.slice(2));
  const { mode, env } = parsed;
  const bucketTarget = parsed.bucketTarget ?? "private";
  loadEnvSilently();

  const { keyId, applicationKey, bucketName } = getB2Credentials(
    env,
    bucketTarget,
  );

  let desiredRules = null;
  if (mode === "plan" || mode === "apply") {
    desiredRules = readCorsConfigFile(env, process.cwd(), bucketTarget);
    const { warnings } = validateCorsRules(desiredRules, env, {
      allowPlaceholder: mode === "plan",
    });
    for (const warning of warnings) {
      console.warn(`[WARN] ${warning}`);
    }
  }

  const authInfo = await authorizeB2Account(keyId, applicationKey);

  if (!authInfo.capabilities.includes("listBuckets")) {
    throw new Error(
      `Current B2 application key lacks "listBuckets" capability (capabilities: ${authInfo.capabilities.join(", ") || "none"}). Use a separate B2 key with "listBuckets" (and "writeBuckets" for --apply) via B2_CORS_KEY_ID / B2_CORS_APPLICATION_KEY.`,
    );
  }

  const bucket = await fetchB2Bucket(authInfo, bucketName);

  if (mode === "show") {
    console.log(
      JSON.stringify(
        {
          mode: "show (read-only)",
          bucketName: bucket.bucketName,
          bucketType: bucket.bucketType,
          revision: bucket.revision,
          corsRules: bucket.corsRules,
        },
        null,
        2,
      ),
    );
    return;
  }

  const diff = diffCorsRules(bucket.corsRules, desiredRules);

  if (mode === "plan") {
    console.log(
      JSON.stringify(
        {
          mode: "plan (dry-run, no changes written)",
          env,
          bucketName: bucket.bucketName,
          revision: bucket.revision,
          hasChanges: diff.hasChanges,
          currentRules: diff.current,
          desiredRules: diff.desired,
        },
        null,
        2,
      ),
    );
    return;
  }

  if (!authInfo.capabilities.includes("writeBuckets")) {
    throw new Error(
      `Current B2 application key lacks "writeBuckets" capability (capabilities: ${authInfo.capabilities.join(", ") || "none"}). Pass a separate B2 admin/CORS key via B2_CORS_KEY_ID / B2_CORS_APPLICATION_KEY.`,
    );
  }

  if (!diff.hasChanges) {
    console.log(
      JSON.stringify(
        {
          mode: "apply",
          env,
          bucketName: bucket.bucketName,
          revision: bucket.revision,
          updated: false,
          message: "Bucket CORS rules already match desired config.",
        },
        null,
        2,
      ),
    );
    return;
  }

  const updated = await updateB2BucketCors(authInfo, bucket, desiredRules);
  console.log(
    JSON.stringify(
      {
        mode: "apply",
        env,
        bucketName: updated.bucketName,
        revision: updated.revision,
        updated: true,
        corsRules: updated.corsRules,
      },
      null,
      2,
    ),
  );
}

const isDirectEntrypoint =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectEntrypoint) {
  runCli().catch((error) => {
    console.error(
      error instanceof Error ? error.message : "Failed to run B2 CORS script.",
    );
    process.exit(1);
  });
}
