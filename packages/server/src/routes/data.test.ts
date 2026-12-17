import type {
  EditorialData,
  EditorialDiffResponse,
} from "@isardsat/editorial-common";
import type { MiddlewareHandler } from "hono";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  config,
  createEditorialDirectory,
  FILES_URL,
} from "../__fixtures__/editorial.js";
import { createContent, item } from "../__fixtures__/schema.js";
import { createCache } from "../lib/cache.js";
import { createLocks, type Locks } from "../lib/locks.js";
import { createStorage } from "../lib/storage.js";
import { createDataRoutes } from "./data.js";

// Protected routes require a Firebase token, which is tested in auth.test.ts.
// The mock lets requests through and marks the responses of routes that use it.
const AUTH_HEADER = "x-test-auth";
vi.mock("../lib/middleware/auth.js", () => ({
  firebaseAuth: (): MiddlewareHandler => async (c, next) => {
    await next();
    c.header("x-test-auth", "checked");
  },
}));

const PREVIEW_ORIGIN = "http://localhost";

let editorial: Awaited<ReturnType<typeof createEditorialDirectory>>;
let app: ReturnType<typeof createDataRoutes>;

beforeAll(async () => {
  editorial = await createEditorialDirectory();
  app = createDataRoutes(
    config,
    createStorage(editorial.directory),
    createCache(),
    createLocks(),
  );
});

afterAll(async () => {
  await editorial.remove();
});

// Response bodies are checked against the fixture, so they are left untyped
const getJson = async (path: string): Promise<any> => {
  const response = await app.request(path);
  expect(response.status).toBe(200);
  return response.json();
};

const expectedSummary = (origin: string) =>
  `![Port](${origin}/ports/banjul.jpg) <img src="${origin}/ports/dock.jpg" alt="">`;

const expectedBlocks = (origin: string) => [
  { _block: "text", body: `Intro ![](${origin}/images/inline.png)` },
  { _block: "image", file: `${origin}/images/a.png`, caption: "A" },
  { _block: "image", file: "https://cdn.example.com/b.png", caption: "B" },
  { _block: "quote", author: "ada", tags: ["tech", "missing"] },
  { _block: "video", file: "videos/v.mp4", author: "ada" },
];

describe("GET /data/:itemType", () => {
  it("returns file URLs inside blocks", async () => {
    const { hello } = await getJson("/data/article");

    expect(hello.cover).toBe(`${FILES_URL}/covers/hello.png`);
    expect(hello.summary).toBe(expectedSummary(FILES_URL));
    expect(hello.author).toBe("bob");
    expect(hello.content).toEqual(expectedBlocks(FILES_URL));
  });

  it("uses the request origin for preview data", async () => {
    const { hello } = await getJson("/data/article?preview=true");

    expect(hello.summary).toBe(expectedSummary(PREVIEW_ORIGIN));
    expect(hello.content).toEqual(expectedBlocks(PREVIEW_ORIGIN));
  });

  it("resolves references and file URLs inside blocks with resolve", async () => {
    const { hello } = await getJson("/data/article?resolve=true");

    expect(hello.author.id).toBe("bob");
    expect(hello.author.mentor.avatar).toBe(`${FILES_URL}/authors/ada.png`);
    expect(hello.tags.map((tag: { id: string }) => tag.id)).toEqual([
      "news",
      "tech",
    ]);
    expect(hello.summary).toBe(expectedSummary(FILES_URL));
    expect(hello.content[0]).toEqual(expectedBlocks(FILES_URL)[0]);
    expect(hello.content[1].file).toBe(`${FILES_URL}/images/a.png`);
    expect(hello.content[3].author).toMatchObject({
      id: "ada",
      avatar: `${FILES_URL}/authors/ada.png`,
    });
    expect(hello.content[3].tags).toMatchObject([{ id: "tech" }]);
    expect(hello.content[4]).toEqual(expectedBlocks(FILES_URL)[4]);
  });

  it("returns 404 for unknown collections", async () => {
    const response = await app.request("/data/unknown");

    expect(response.status).toBe(404);
  });
});

describe("GET /data/:itemType/:id", () => {
  it("returns file URLs inside blocks", async () => {
    const hello = await getJson("/data/article/hello");

    expect(hello.cover).toBe(`${FILES_URL}/covers/hello.png`);
    expect(hello.summary).toBe(expectedSummary(FILES_URL));
    expect(hello.author).toBe("bob");
    expect(hello.content).toEqual(expectedBlocks(FILES_URL));
  });

  it("resolves references and file URLs inside blocks with resolve", async () => {
    const hello = await getJson("/data/article/hello?resolve=true");

    expect(hello.author.id).toBe("bob");
    expect(hello.content[1].file).toBe(`${FILES_URL}/images/a.png`);
    expect(hello.content[3].author).toMatchObject({
      id: "ada",
      avatar: `${FILES_URL}/authors/ada.png`,
    });
    expect(hello.content[3].tags).toMatchObject([{ id: "tech" }]);
  });

  it("uses the request origin for markdown images in preview data", async () => {
    const hello = await getJson(
      "/data/article/hello?preview=true&resolve=true",
    );

    expect(hello.summary).toBe(expectedSummary(PREVIEW_ORIGIN));
    expect(hello.content[0]).toEqual(expectedBlocks(PREVIEW_ORIGIN)[0]);
  });

  it("keeps relative markdown image paths in the stored content", async () => {
    await getJson("/data/article/hello?resolve=true");

    const { article } = await editorial.readData();
    expect(article.hello.summary).toBe(createContent().article.hello.summary);
    expect((article.hello.content as unknown[])[0]).toEqual(
      (createContent().article.hello.content as unknown[])[0],
    );
  });

  it("returns the same item on repeated requests", async () => {
    // The routes cache the content, so resolving must not mutate it
    const first = await getJson("/data/article/hello?resolve=true");
    const second = await getJson("/data/article/hello?resolve=true");
    const plain = await getJson("/data/article/hello");

    expect(second).toEqual(first);
    expect(plain.content).toEqual(expectedBlocks(FILES_URL));
  });

  it("returns 404 for unknown items", async () => {
    const response = await app.request("/data/article/unknown");

    expect(response.status).toBe(404);
  });
});

describe("write routes", () => {
  let editorial: Awaited<ReturnType<typeof createEditorialDirectory>>;
  let locks: Locks;
  let app: ReturnType<typeof createDataRoutes>;

  beforeEach(async () => {
    editorial = await createEditorialDirectory();
    locks = createLocks();
    app = createDataRoutes(
      config,
      createStorage(editorial.directory),
      createCache(),
      locks,
    );
  });

  afterEach(async () => {
    await editorial.remove();
  });

  const send = (
    method: string,
    path: string,
    body?: unknown,
    session?: string,
  ) =>
    app.request(path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(session ? { "Editorial-Session": session } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  const getJson = async (path: string): Promise<any> => {
    const response = await app.request(path);
    expect(response.status).toBe(200);
    return response.json();
  };

  describe("PUT /data/:itemType/:id", () => {
    it("creates an item", async () => {
      const response = await send("PUT", "/data/tag/science", {
        type: "tag",
        id: "science",
        name: "Science",
      });

      expect(response.status).toBe(200);
      const { tag } = await editorial.readData();
      expect(tag.science).toMatchObject({
        id: "science",
        name: "Science",
        isDraft: false,
      });
    });

    it("returns 409 for an existing id and keeps the item", async () => {
      const response = await send("PUT", "/data/tag/news", {
        type: "tag",
        id: "news",
        name: "Overwritten",
      });

      expect(response.status).toBe(409);
      expect((await editorial.readData()).tag.news.name).toBe("News");
    });
  });

  describe("PATCH /data/:itemType/:id", () => {
    it("updates an item without touching other items", async () => {
      const before = await editorial.readData();

      const response = await send("PATCH", "/data/tag/news", {
        type: "tag",
        name: "Breaking news",
      });

      expect(response.status).toBe(200);
      const after = await editorial.readData();
      expect(after.tag.news).toMatchObject({
        id: "news",
        name: "Breaking news",
      });
      expect(after.tag.news.updatedAt).not.toBe(before.tag.news.updatedAt);
      expect(after.tag.news.createdAt).toBe(before.tag.news.createdAt);
      expect({ ...after, tag: {} }).toEqual({ ...before, tag: {} });
      expect(after.tag.tech).toEqual(before.tag.tech);
    });

    it("renames an item and the references to it", async () => {
      const response = await send("PATCH", "/data/author/ada", {
        type: "author",
        newId: "ada-lovelace",
      });

      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ id: "ada-lovelace" });

      const { author, article } = await editorial.readData();
      expect(Object.keys(author)).toEqual(["bob", "ada-lovelace"]);
      expect(author["ada-lovelace"]).toMatchObject({
        id: "ada-lovelace",
        name: "Ada",
      });
      expect(author["ada-lovelace"]).not.toHaveProperty("newId");
      expect(author.bob.mentor).toBe("ada-lovelace");

      const blocks = article.hello.content as Record<string, unknown>[];
      expect(blocks[3].author).toBe("ada-lovelace");
      // Blocks of unknown types are left as they are
      expect(blocks[4].author).toBe("ada");
    });

    it("returns 409 when the new id is taken and changes nothing", async () => {
      const before = await editorial.readData();

      const response = await send("PATCH", "/data/author/ada", {
        type: "author",
        newId: "bob",
      });

      expect(response.status).toBe(409);
      expect(await editorial.readData()).toEqual(before);
    });

    it("returns 404 for a missing item and doesn't create it", async () => {
      const before = await editorial.readData();

      const missingItem = await send("PATCH", "/data/tag/missing", {
        type: "tag",
        name: "Missing",
      });
      const unknownType = await send("PATCH", "/data/unknown/missing", {
        type: "unknown",
        name: "Missing",
      });

      expect(missingItem.status).toBe(404);
      expect(unknownType.status).toBe(404);
      expect(await editorial.readData()).toEqual(before);
    });

    it("returns 404 when saving an item someone else renamed", async () => {
      await send("PATCH", "/data/author/ada", {
        type: "author",
        newId: "ada-lovelace",
      });
      const afterRename = await editorial.readData();

      // A form opened before the rename still saves to the old id
      const response = await send("PATCH", "/data/author/ada", {
        type: "author",
        id: "ada",
        name: "Ada",
      });

      expect(response.status).toBe(404);
      expect(await editorial.readData()).toEqual(afterRename);
    });

    it("returns the updated item in later GET requests", async () => {
      // Fill the content cache first
      const { hello } = await getJson("/data/article?preview=true");
      expect(hello.title).toBe("Hello");

      await send("PATCH", "/data/article/hello", {
        type: "article",
        title: "Hello again",
      });

      const updated = await getJson("/data/article?preview=true");
      expect(updated.hello.title).toBe("Hello again");
      const item = await getJson("/data/article/hello?preview=true");
      expect(item.title).toBe("Hello again");
    });
  });

  describe("DELETE /data/:itemType/:id", () => {
    it("deletes the item and clears select references to it", async () => {
      const response = await send("DELETE", "/data/author/bob");

      expect(response.status).toBe(200);
      const { author, article } = await editorial.readData();
      expect(author).not.toHaveProperty("bob");
      expect(article.hello.author).toBeNull();
    });

    it("removes multiselect references, including inside blocks", async () => {
      await send("DELETE", "/data/tag/tech");

      const { tag, article } = await editorial.readData();
      expect(Object.keys(tag)).toEqual(["news"]);
      expect(article.hello.tags).toEqual(["news", "missing"]);
      const blocks = article.hello.content as Record<string, unknown>[];
      expect(blocks[3].tags).toEqual(["missing"]);
    });

    it("returns 404 for a missing item and changes nothing", async () => {
      const before = await editorial.readData();

      const missingItem = await send("DELETE", "/data/tag/missing");
      const unknownType = await send("DELETE", "/data/unknown/missing");

      expect(missingItem.status).toBe(404);
      expect(unknownType.status).toBe(404);
      expect(await editorial.readData()).toEqual(before);
    });

    it("leaves production data untouched", async () => {
      const before = await editorial.readData("data.prod.json");

      await send("DELETE", "/data/author/bob");

      expect(await editorial.readData("data.prod.json")).toEqual(before);
    });
  });

  describe("locked items", () => {
    const alice = { id: "alice", name: "Alice" };

    beforeEach(() => {
      locks.acquire("author", "ada", "tab-a", alice);
    });

    it("rejects updates and deletes from other sessions", async () => {
      const before = await editorial.readData();

      const update = await send(
        "PATCH",
        "/data/author/ada",
        { type: "author", name: "Overwritten" },
        "tab-b",
      );
      const remove = await send(
        "DELETE",
        "/data/author/ada",
        undefined,
        "tab-b",
      );

      expect(update.status).toBe(423);
      expect(await update.json()).toMatchObject({ lock: { user: alice } });
      expect(remove.status).toBe(423);
      expect(await editorial.readData()).toEqual(before);
    });

    it("accepts updates from the session holding the lock", async () => {
      const response = await send(
        "PATCH",
        "/data/author/ada",
        { type: "author", name: "Ada Lovelace" },
        "tab-a",
      );

      expect(response.status).toBe(200);
      expect((await editorial.readData()).author.ada.name).toBe("Ada Lovelace");
    });

    it("accepts writes without a session, as API clients send them", async () => {
      const response = await send("PATCH", "/data/author/ada", {
        type: "author",
        name: "From a script",
      });

      expect(response.status).toBe(200);
      expect((await editorial.readData()).author.ada.name).toBe(
        "From a script",
      );
    });

    it("moves the lock when the holder renames the item", async () => {
      await send(
        "PATCH",
        "/data/author/ada",
        { type: "author", newId: "ada-lovelace" },
        "tab-a",
      );

      expect(locks.get("author", "ada")).toBeNull();
      expect(locks.get("author", "ada-lovelace")).toMatchObject({
        user: alice,
      });
    });

    it("removes the lock when the holder deletes the item", async () => {
      const response = await send(
        "DELETE",
        "/data/author/ada",
        undefined,
        "tab-a",
      );

      expect(response.status).toBe(200);
      expect(locks.get("author", "ada")).toBeNull();
    });
  });

  describe("concurrent writes", () => {
    it("keeps the changes of parallel updates to different items", async () => {
      const responses = await Promise.all([
        send("PATCH", "/data/tag/news", { type: "tag", name: "News 2" }),
        send("PATCH", "/data/tag/tech", { type: "tag", name: "Tech 2" }),
        send("PATCH", "/data/author/bob", { type: "author", name: "Bob 2" }),
        send("PUT", "/data/tag/science", {
          type: "tag",
          id: "science",
          name: "Science",
        }),
      ]);

      expect(responses.map((response) => response.status)).toEqual([
        200, 200, 200, 200,
      ]);
      const { tag, author } = await editorial.readData();
      expect(tag.news.name).toBe("News 2");
      expect(tag.tech.name).toBe("Tech 2");
      expect(tag.science.name).toBe("Science");
      expect(author.bob.name).toBe("Bob 2");
    });

    it("keeps an update made while references are repaired", async () => {
      const [rename, update] = await Promise.all([
        send("PATCH", "/data/author/ada", {
          type: "author",
          newId: "ada-lovelace",
        }),
        send("PATCH", "/data/article/hello", {
          type: "article",
          title: "Hello again",
        }),
      ]);

      expect(rename.status).toBe(200);
      expect(update.status).toBe(200);
      const { author, article } = await editorial.readData();
      expect(author.bob.mentor).toBe("ada-lovelace");
      expect(article.hello.title).toBe("Hello again");
    });

    it("creates an item only once when the same id is created in parallel", async () => {
      const body = { type: "tag", id: "science", name: "Science" };

      const responses = await Promise.all([
        send("PUT", "/data/tag/science", body),
        send("PUT", "/data/tag/science", { ...body, name: "Other" }),
      ]);

      expect(responses.map((response) => response.status)).toEqual([200, 409]);
      expect((await editorial.readData()).tag.science.name).toBe("Science");
    });
  });
});

describe("GET /environments/diff", () => {
  let editorial: Awaited<ReturnType<typeof createEditorialDirectory>>;

  afterEach(async () => {
    await editorial.remove();
  });

  const getDiff = async (
    preview: EditorialData,
    production: EditorialData,
  ): Promise<EditorialDiffResponse> => {
    editorial = await createEditorialDirectory({ preview, production });
    const app = createDataRoutes(
      config,
      createStorage(editorial.directory),
      createCache(),
      createLocks(),
    );
    const response = await app.request("/environments/diff");
    expect(response.status).toBe(200);
    return (await response.json()) as EditorialDiffResponse;
  };

  const updatedAt = "2026-02-01T00:00:00.000Z";

  it("requires authentication", async () => {
    editorial = await createEditorialDirectory();
    const app = createDataRoutes(
      config,
      createStorage(editorial.directory),
      createCache(),
      createLocks(),
    );
    const response = await app.request("/environments/diff");

    expect(response.headers.get(AUTH_HEADER)).toBe("checked");
  });

  it("returns nothing when preview and production match", async () => {
    expect(await getDiff(createContent(), createContent())).toEqual({
      collections: {},
      singles: {},
    });
  });

  it("lists added, modified and deleted items of collections", async () => {
    const preview = createContent();
    const production = createContent();
    preview.article.hello = {
      ...preview.article.hello,
      title: "Hello again",
      updatedAt,
    };
    preview.article.fresh = item("fresh", { title: "Fresh" });
    production.article.gone = item("gone", { title: "Gone" });

    const { collections } = await getDiff(preview, production);

    expect(Object.keys(collections)).toEqual(["article"]);
    const { added, modified, deleted } = collections.article;
    expect(added.map(({ id }) => id)).toEqual(["fresh"]);
    expect(modified).toMatchObject([{ id: "hello", changedFields: ["title"] }]);
    expect(deleted.map(({ id }) => id)).toEqual(["gone"]);
  });

  it("detects changes inside blocks", async () => {
    const preview = createContent();
    const blocks = preview.article.hello.content as Record<string, unknown>[];
    preview.article.hello = {
      ...preview.article.hello,
      content: [blocks[1], blocks[0], ...blocks.slice(2)],
      updatedAt,
    };

    const { collections } = await getDiff(preview, createContent());

    expect(collections.article.modified).toMatchObject([
      { id: "hello", changedFields: ["content"] },
    ]);
  });

  it("ignores new drafts and items whose only change is updatedAt", async () => {
    const preview = createContent();
    preview.article.wip = item("wip", { title: "Draft", isDraft: true });
    preview.tag.news = { ...preview.tag.news, updatedAt };

    expect(await getDiff(preview, createContent())).toEqual({
      collections: {},
      singles: {},
    });
  });

  describe("singletons", () => {
    const settings = (values: Record<string, unknown> = {}) => ({
      default: item("default", { siteName: "Site", ...values }),
    });

    it("lists a modified singleton with its changed fields", async () => {
      const { singles } = await getDiff(
        { settings: settings({ siteName: "New site", updatedAt }) },
        { settings: settings() },
      );

      expect(singles).toEqual({
        settings: expect.objectContaining({
          status: "modified",
          updatedAt,
          changedFields: ["siteName"],
        }),
      });
    });

    it("lists an added singleton", async () => {
      const { singles } = await getDiff({ settings: settings() }, {});

      expect(singles.settings).toMatchObject({ status: "added" });
      expect(singles.settings.changedFields).toContain("siteName");
    });

    it("ignores an added draft singleton", async () => {
      const { singles } = await getDiff(
        { settings: settings({ isDraft: true }) },
        {},
      );

      expect(singles).toEqual({});
    });

    it("lists a deleted singleton", async () => {
      const { singles } = await getDiff(
        { settings: {} },
        { settings: settings() },
      );

      expect(singles.settings).toMatchObject({ status: "deleted" });
    });

    it("ignores a singleton whose only change is updatedAt", async () => {
      const { singles } = await getDiff(
        { settings: settings({ updatedAt }) },
        { settings: settings() },
      );

      expect(singles).toEqual({});
    });
  });
});
