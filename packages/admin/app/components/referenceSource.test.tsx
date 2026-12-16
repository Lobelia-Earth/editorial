import ItemForm from "@/components/itemForm";
import { createStore } from "@/lib/store/createStore";
import { editorialApi } from "@/lib/store/slices/editorialApi";
import {
  EditorialSchemaSchema,
  type EditorialData,
  type EditorialDataItem,
} from "@isardsat/editorial-common";
import { render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { stubApi } from "../../test/apiMock";

// MDXEditor doesn't run in jsdom, see test/mdxeditorMock.tsx
vi.mock("@mdxeditor/editor", () => import("../../test/mdxeditorMock"));

const schema = EditorialSchemaSchema.parse({
  jobOffers: {
    displayName: "Job offers",
    fields: { title: { type: "string", displayName: "Title" } },
  },
  about: {
    displayName: "About",
    singleton: true,
    fields: {
      featuredOffer: {
        type: "select",
        displayName: "Featured offer",
        choicesFixed: ["$jobOffers"],
        optional: true,
      },
      openOffers: {
        type: "multiselect",
        displayName: "Open offers",
        choicesFixed: ["$jobOffers"],
        optional: true,
      },
      team: {
        type: "select",
        displayName: "Team",
        choicesFixed: ["$teams"],
        optional: true,
      },
    },
  },
});

const item = (id: string, values: Record<string, unknown> = {}) =>
  ({
    id,
    isDraft: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...values,
  }) as EditorialDataItem;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function renderAbout(
  about: EditorialDataItem,
  jobOffers: EditorialData[string],
) {
  stubApi(about);
  const store = createStore();
  // Seed the API cache so nothing is fetched on render
  await store.dispatch(
    editorialApi.util.upsertQueryData("getData", undefined, {
      jobOffers,
      about: { default: about },
    }),
  );
  await store.dispatch(
    editorialApi.util.upsertQueryData("getSchema", undefined, schema),
  );

  const router = createMemoryRouter(
    [
      {
        path: "/admin/dashboard/about/default",
        element: (
          <ItemForm
            itemType="about"
            fields={schema.about.fields}
            data={about}
            isSingleton
          />
        ),
      },
    ],
    { initialEntries: ["/admin/dashboard/about/default"] },
  );

  render(
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>,
  );
  await screen.findByRole("button", { name: "Save" });
}

describe("referenced fields", () => {
  it("links to the collection the options come from", async () => {
    await renderAbout(item("default"), { dev: item("dev") });

    const links = screen.getAllByRole("link", { name: "Job offers" });
    expect(links).toHaveLength(2);
    for (const link of links) {
      expect(link.getAttribute("href")).toBe("/admin/dashboard/jobOffers");
      expect(link.getAttribute("target")).toBe("_blank");
    }
    expect(screen.getAllByText(/Options from/)).toHaveLength(2);
  });

  it("offers to create an item when the collection is empty", async () => {
    await renderAbout(item("default"), {});

    expect(screen.getAllByText(/No items in/)).toHaveLength(2);
    expect(
      screen.getAllByRole("link", { name: "Create one" })[0],
    ).toHaveProperty("pathname", "/admin/dashboard/jobOffers/new");
  });

  it("links to the selected items that exist", async () => {
    await renderAbout(
      item("default", { featuredOffer: "dev", openOffers: ["dev", "gone"] }),
      { dev: item("dev"), design: item("design") },
    );

    const openDev = screen.getAllByRole("link", { name: "Open dev" });
    expect(openDev).toHaveLength(2);
    for (const link of openDev) {
      expect(link.getAttribute("href")).toBe("/admin/dashboard/jobOffers/dev");
    }
    expect(screen.queryByRole("link", { name: "Open gone" })).toBeNull();
  });

  it("warns when the referenced collection is not in the schema", async () => {
    await renderAbout(item("default"), {});

    expect(
      screen.getByText(/"teams", which is not defined in the schema/),
    ).toBeTruthy();
  });
});
