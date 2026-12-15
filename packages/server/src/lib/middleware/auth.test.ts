import { Hono } from "hono";
import { afterEach, describe, expect, it, vi } from "vitest";
import { firebaseAuth, getTokenUser, isAuthorizedEditor } from "./auth.js";

const TEST_CONFIG = {
  projectId: "test-project",
  databaseURL: "https://test-project.firebaseio.com",
  dbUsersPath: "users",
};

const createApp = () => {
  const handler = vi.fn(() => new Response("ok"));
  const app = new Hono();
  app.get("/", firebaseAuth(TEST_CONFIG), handler);
  return { app, handler };
};

describe("firebaseAuth", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each([
    ["no header", undefined],
    ["a non-bearer header", "Basic dXNlcjpwYXNz"],
  ])("rejects requests with %s", async (_, authorization) => {
    const { app, handler } = createApp();

    const response = await app.request("/", {
      headers: authorization ? { Authorization: authorization } : {},
    });

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      error: "Unauthorized: Missing or invalid authorization header",
    });
    expect(handler).not.toHaveBeenCalled();
  });

  it("rejects malformed tokens", async () => {
    // Malformed tokens fail before the Google keys are fetched
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const { app, handler } = createApp();

    const response = await app.request("/", {
      headers: { Authorization: "Bearer not-a-jwt" },
    });

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      error: "Unauthorized: Invalid token",
    });
    expect(handler).not.toHaveBeenCalled();
    expect(consoleError).toHaveBeenCalled();
    // The editor lookup must not run for an invalid token
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("isAuthorizedEditor", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const config = {
    databaseURL: "https://test-project.firebaseio.com/",
    dbUsersPath: "users",
  };

  it("returns false without an email, and does not call the database", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);

    expect(await isAuthorizedEditor(undefined, "token", config)).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("queries the user's entry with their token and allows a known editor", async () => {
    const fetch = vi.fn(
      async () => new Response(JSON.stringify({ role: "editor" })),
    );
    vi.stubGlobal("fetch", fetch);

    const allowed = await isAuthorizedEditor(
      "ada@example.com",
      "id-token",
      config,
    );

    expect(allowed).toBe(true);
    // Trailing slash stripped, email key derived, token passed as ?auth
    expect(fetch).toHaveBeenCalledWith(
      "https://test-project.firebaseio.com/users/ada_example_com.json?auth=id-token",
    );
  });

  it("denies a user with no entry (null)", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("null")));

    expect(await isAuthorizedEditor("stranger@example.com", "t", config)).toBe(
      false,
    );
  });

  it("fails closed when the database responds with an error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("denied", { status: 401 })),
    );

    expect(await isAuthorizedEditor("ada@example.com", "t", config)).toBe(
      false,
    );
  });
});

describe("getTokenUser", () => {
  it("uses the name, then the email, of the token", () => {
    expect(
      getTokenUser({ sub: "u1", name: "Ada", email: "ada@example.com" }),
    ).toEqual({ id: "u1", name: "Ada" });
    expect(getTokenUser({ sub: "u1", email: "ada@example.com" })).toEqual({
      id: "u1",
      name: "ada@example.com",
    });
    expect(getTokenUser({ sub: "u1" })).toEqual({ id: "u1", name: null });
  });
});
