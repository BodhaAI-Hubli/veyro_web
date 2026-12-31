import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  diffCorsRules,
  parseCliArgs,
  validateCorsRules,
  validateOrigin,
} from "./apply-b2-cors.mjs";

const devConfigPath = path.resolve(process.cwd(), "infra/b2-cors.dev.json");
const prodConfigPath = path.resolve(process.cwd(), "infra/b2-cors.prod.json");

describe("scripts/apply-b2-cors", () => {
  it("parses CLI modes safely (show, plan default, and explicit --apply)", () => {
    expect(parseCliArgs(["--show"])).toEqual({ mode: "show", env: "dev" });
    expect(parseCliArgs(["dev"])).toEqual({ mode: "plan", env: "dev" });
    expect(parseCliArgs(["dev", "--apply"])).toEqual({
      mode: "apply",
      env: "dev",
    });
    expect(parseCliArgs(["prod"])).toEqual({ mode: "plan", env: "prod" });
    expect(parseCliArgs(["prod", "--apply"])).toEqual({
      mode: "apply",
      env: "prod",
    });

    expect(() => parseCliArgs([])).toThrow("Missing environment");
    expect(() => parseCliArgs(["--show", "--apply"])).toThrow(
      "--show and --apply",
    );
    expect(() => parseCliArgs(["staging"])).toThrow("Unknown argument");
  });

  it("validates infra/b2-cors.dev.json cleanly", () => {
    const devRules = JSON.parse(fs.readFileSync(devConfigPath, "utf8"));
    expect(validateCorsRules(devRules, "dev")).toEqual({
      valid: true,
      warnings: [],
    });
  });

  it("refuses infra/b2-cors.prod.json on apply while placeholder is present, and warns on plan", () => {
    const prodRules = JSON.parse(fs.readFileSync(prodConfigPath, "utf8"));

    expect(() => validateCorsRules(prodRules, "prod")).toThrow(
      "REPLACE-WITH-PRODUCTION-DOMAIN",
    );

    const planCheck = validateCorsRules(prodRules, "prod", {
      allowPlaceholder: true,
    });
    expect(planCheck.valid).toBe(true);
    expect(planCheck.warnings).toHaveLength(1);
  });

  it("refuses wildcard '*' origins in prod", () => {
    const wildcardProd = [
      {
        corsRuleName: "veyro-browser-upload",
        allowedOrigins: ["*"],
        allowedOperations: ["s3_put", "s3_get", "s3_head"],
        allowedHeaders: ["*"],
        exposeHeaders: ["ETag"],
        maxAgeSeconds: 3600,
      },
    ];

    expect(() => validateCorsRules(wildcardProd, "prod")).toThrow(
      "forbidden in prod",
    );
    expect(() =>
      validateCorsRules(
        [
          {
            ...wildcardProd[0],
            allowedOrigins: ["https://*.veyro.in"],
          },
        ],
        "prod",
      ),
    ).toThrow("forbidden in prod");
  });

  it("validates origin syntax strictly (scheme + host + optional port, no trailing slash or path)", () => {
    expect(validateOrigin("http://localhost:3000", "dev")).toBeNull();
    expect(validateOrigin("https://veyro.in", "prod")).toBeNull();
    expect(validateOrigin("https://app.veyro.in:8443", "prod")).toBeNull();

    expect(validateOrigin("http://localhost:3000/", "dev")).toContain(
      "no trailing slash",
    );
    expect(validateOrigin("https://veyro.in/upload", "prod")).toContain(
      "no trailing slash",
    );
    expect(validateOrigin("localhost:3000", "dev")).toContain(
      "http:// or https://",
    );
    expect(validateOrigin("https://user:pass@veyro.in", "prod")).toContain(
      "credentials",
    );
    expect(validateOrigin("ftp://veyro.in", "prod")).toContain(
      "http:// or https://",
    );
  });

  it("requires s3_put, s3_get, s3_head and ETag exposure", () => {
    const missingPut = [
      {
        corsRuleName: "veyro-browser-upload",
        allowedOrigins: ["https://veyro.in"],
        allowedOperations: ["s3_get", "s3_head"],
        allowedHeaders: ["*"],
        exposeHeaders: ["ETag"],
        maxAgeSeconds: 3600,
      },
    ];
    expect(() => validateCorsRules(missingPut, "prod")).toThrow(
      'include "s3_put"',
    );

    const missingEtag = [
      {
        corsRuleName: "veyro-browser-upload",
        allowedOrigins: ["https://veyro.in"],
        allowedOperations: ["s3_put", "s3_get", "s3_head"],
        allowedHeaders: ["*"],
        exposeHeaders: [],
        maxAgeSeconds: 3600,
      },
    ];
    expect(() => validateCorsRules(missingEtag, "prod")).toThrow(
      'include "ETag"',
    );
  });

  it("detects rule diffs accurately without mutating inputs", () => {
    const devRules = JSON.parse(fs.readFileSync(devConfigPath, "utf8"));
    expect(diffCorsRules(devRules, devRules).hasChanges).toBe(false);
    expect(diffCorsRules([], devRules).hasChanges).toBe(true);
  });

  it("supports selecting the public channel-image bucket via --bucket", () => {
    expect(parseCliArgs(["dev", "--bucket", "public"])).toEqual({
      mode: "plan",
      env: "dev",
      bucketTarget: "public",
    });
    expect(parseCliArgs(["prod", "--apply", "--bucket=public"])).toEqual({
      mode: "apply",
      env: "prod",
      bucketTarget: "public",
    });
    expect(parseCliArgs(["--show", "--bucket", "public"])).toEqual({
      mode: "show",
      env: "dev",
      bucketTarget: "public",
    });
    expect(() => parseCliArgs(["dev", "--bucket", "unknown"])).toThrow(
      "Invalid --bucket value",
    );

    const publicDevRules = JSON.parse(
      fs.readFileSync(
        path.resolve(process.cwd(), "infra/b2-cors.public.dev.json"),
        "utf8",
      ),
    );
    expect(validateCorsRules(publicDevRules, "dev")).toEqual({
      valid: true,
      warnings: [],
    });

    const publicProdRules = JSON.parse(
      fs.readFileSync(
        path.resolve(process.cwd(), "infra/b2-cors.public.prod.json"),
        "utf8",
      ),
    );
    expect(validateCorsRules(publicProdRules, "prod")).toEqual({
      valid: true,
      warnings: [],
    });
    expect(() =>
      validateCorsRules(
        [
          {
            ...publicProdRules[0],
            allowedOrigins: ["https://veyro-web-kappa.vercel.app/"],
          },
        ],
        "prod",
      ),
    ).toThrow("https://veyro-web-kappa.vercel.app/");
  });
});
