import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { stubEnv, unstubAllEnvs } from "./support/bun-compat";
import {
  integrationDatabaseUrl,
  migrationContractDatabaseUrl,
  worktreeSlug,
} from "./support/integration-database";
import { useWebIntegrationDatabase } from "./integration/web-database";

describe("disposable integration database boundary", () => {
  beforeEach(() => {
    stubEnv("TEST_DATABASE_URL", undefined);
    stubEnv("TEST_DATABASE_DISPOSABLE", undefined);
    stubEnv("DATABASE_URL", "postgresql://test:test@localhost:5433/sigura_development");
  });

  afterEach(() => unstubAllEnvs());

  test("never derives a test connection from the application DATABASE_URL", () => {
    expect(() => integrationDatabaseUrl()).toThrow("TEST_DATABASE_URL");
    expect(() => migrationContractDatabaseUrl()).toThrow("TEST_DATABASE_URL");
  });

  test("requires explicit confirmation that the configured server is disposable", () => {
    stubEnv("TEST_DATABASE_URL", "postgresql://test:test@127.0.0.1:55432/sigura_test");
    expect(() => integrationDatabaseUrl()).toThrow("TEST_DATABASE_DISPOSABLE=1");
  });

  test.each([
    "postgresql://test:test@127.0.0.1:55432/sigura_development",
    "postgresql://test:test@example.com:55432/sigura_test",
    "https://127.0.0.1:55432/sigura_test",
    "postgresql://test:test@127.0.0.1:55432/sigura_test?host=production.example.com",
  ])("rejects unsafe targets: %s", (url) => {
    stubEnv("TEST_DATABASE_DISPOSABLE", "1");
    stubEnv("TEST_DATABASE_URL", url);
    expect(() => integrationDatabaseUrl()).toThrow();
    expect(() => migrationContractDatabaseUrl()).toThrow();
  });

  test("uses only the selected disposable server for both isolated databases", () => {
    stubEnv("TEST_DATABASE_DISPOSABLE", "1");
    stubEnv("TEST_DATABASE_URL", "postgresql://test:test@127.0.0.1:55432/sigura_test");
    expect(integrationDatabaseUrl()).toBe("postgresql://test:test@127.0.0.1:55432/sigura_test");
    expect(migrationContractDatabaseUrl()).toBe(
      "postgresql://test:test@127.0.0.1:55432/sigura_migration_test",
    );
  });

  test("encoded database names cannot collapse the migration and integration targets", () => {
    stubEnv("TEST_DATABASE_DISPOSABLE", "1");
    stubEnv("TEST_DATABASE_URL", "postgresql://test:test@127.0.0.1:55432/sigura_%74est");
    expect(migrationContractDatabaseUrl()).toBe(
      "postgresql://test:test@127.0.0.1:55432/sigura_migration_test",
    );
    expect(migrationContractDatabaseUrl()).not.toBe(integrationDatabaseUrl());
  });

  test("URL tanpa nama database memakai slug worktree", () => {
    stubEnv("TEST_DATABASE_DISPOSABLE", "1");
    stubEnv("TEST_DATABASE_URL", "postgresql://test:test@127.0.0.1:55432/");
    stubEnv("TEST_DB_SLUG", "Fitur-Baru");
    expect(integrationDatabaseUrl()).toBe("postgresql://test:test@127.0.0.1:55432/sigura_fitur_baru_test");
    expect(migrationContractDatabaseUrl()).toBe(
      "postgresql://test:test@127.0.0.1:55432/sigura_fitur_baru_migration_test",
    );
  });

  test("slug: main di checkout utama, basename snake di worktree", () => {
    expect(worktreeSlug("/repo/sigura", {})).toBe("main");
    expect(worktreeSlug("/repo/sigura/.claude/worktrees/test-db.accounts/tests/support", {})).toBe("test_db_accounts");
    expect(worktreeSlug("/repo/sigura", { TEST_DB_SLUG: "lain" })).toBe("lain");
  });

  test("web harness menimpa kedua URL database aplikasi tanpa fallback", () => {
    const appDirectUrl = "postgresql://localhost:5433/sigura_development";
    stubEnv("DIRECT_DATABASE_URL", appDirectUrl);
    expect(() => useWebIntegrationDatabase()).toThrow("TEST_DATABASE_URL");
    expect(process.env.DIRECT_DATABASE_URL).toBe(appDirectUrl);
    expect(process.env.DATABASE_URL).toBe("postgresql://test:test@localhost:5433/sigura_development");

    stubEnv("TEST_DATABASE_URL", "postgresql://test:test@127.0.0.1:55432/sigura_test");
    expect(() => useWebIntegrationDatabase()).toThrow("TEST_DATABASE_DISPOSABLE=1");

    stubEnv("TEST_DATABASE_DISPOSABLE", "1");
    stubEnv("REDIS_URL", "redis://shared:6379");
    expect(useWebIntegrationDatabase()).toBe("postgresql://test:test@127.0.0.1:55432/sigura_test");
    expect(process.env.DATABASE_URL).toBe("postgresql://test:test@127.0.0.1:55432/sigura_test");
    expect(process.env.DIRECT_DATABASE_URL).toBe(process.env.TEST_DATABASE_URL);
    expect(process.env.REDIS_URL).toBeUndefined();
  });
});
