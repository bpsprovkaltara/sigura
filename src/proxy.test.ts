import { describe, expect, it } from "vitest";
import { config } from "./proxy";

describe("proxy matcher", () => {
  it("lets the base URL resolve through the root redirect", () => {
    expect(config.matcher).not.toContain("/");
  });
});
