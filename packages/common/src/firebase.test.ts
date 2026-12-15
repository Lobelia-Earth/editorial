import { describe, expect, it } from "vitest";
import { emailToKey } from "./firebase.js";

describe("emailToKey", () => {
  it("replaces dots and at-signs with underscores", () => {
    expect(emailToKey("ada.lovelace@example.com")).toBe(
      "ada_lovelace_example_com",
    );
  });

  it("leaves a key with no dots or at-signs unchanged", () => {
    expect(emailToKey("plainkey")).toBe("plainkey");
  });
});
