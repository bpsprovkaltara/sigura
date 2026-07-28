import { describe, expect, it } from "bun:test";
import { config } from "./proxy";

describe("proxy matcher", () => {
  it("lets the base URL resolve through the root redirect", () => {
    expect(config.matcher).not.toContain("/");
  });
});
