import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resolveTelemetryConfig } from "./config.js";

// ORKANIA ships with telemetry off. It turns on only when an operator both
// opts in and points it at a collector they run.
describe("telemetry is opt-in", () => {
  beforeEach(() => {
    for (const key of ["CI", "GITHUB_ACTIONS", "PAPERCLIP_TELEMETRY_DISABLED", "DO_NOT_TRACK", "PAPERCLIP_TELEMETRY_ENABLED", "PAPERCLIP_TELEMETRY_ENDPOINT"]) {
      vi.stubEnv(key, "");
    }
  });
  afterEach(() => vi.unstubAllEnvs());

  it("is off with no configuration", () => {
    expect(resolveTelemetryConfig().enabled).toBe(false);
    expect(resolveTelemetryConfig({}).enabled).toBe(false);
  });

  it("stays off when opted in without an endpoint", () => {
    vi.stubEnv("PAPERCLIP_TELEMETRY_ENABLED", "1");
    expect(resolveTelemetryConfig().enabled).toBe(false);
    expect(resolveTelemetryConfig({ enabled: true }).enabled).toBe(false);
  });

  it("stays off when an endpoint is set without opting in", () => {
    vi.stubEnv("PAPERCLIP_TELEMETRY_ENDPOINT", "https://collector.example.test/ingest");
    expect(resolveTelemetryConfig().enabled).toBe(false);
  });

  it("turns on with opt-in and an endpoint", () => {
    vi.stubEnv("PAPERCLIP_TELEMETRY_ENDPOINT", "https://collector.example.test/ingest");
    expect(resolveTelemetryConfig({ enabled: true })).toMatchObject({
      enabled: true,
      endpoint: "https://collector.example.test/ingest",
    });
    vi.stubEnv("PAPERCLIP_TELEMETRY_ENABLED", "1");
    expect(resolveTelemetryConfig().enabled).toBe(true);
  });

  it("opt-out flags still win over opt-in", () => {
    vi.stubEnv("PAPERCLIP_TELEMETRY_ENDPOINT", "https://collector.example.test/ingest");
    vi.stubEnv("PAPERCLIP_TELEMETRY_ENABLED", "1");
    vi.stubEnv("DO_NOT_TRACK", "1");
    expect(resolveTelemetryConfig().enabled).toBe(false);
  });
});
