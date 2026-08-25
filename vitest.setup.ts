import "@testing-library/jest-dom/vitest";

process.env.DATABASE_URL ??= "file:./test.db";
process.env.AUTH_SECRET ??= "test-secret-test-secret-test-secret";
