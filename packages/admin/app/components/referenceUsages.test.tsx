import ItemForm from "@/components/itemForm";
import ReferenceUsages from "@/components/referenceUsages";
import SchemaTable from "@/components/schemaTable";
import type { ReferenceUsage } from "@/hooks/use-reference";
import CollectionsList from "@/routes/dashboard.$collection";
import { createStore } from "@/lib/store/createStore";
import { editorialApi } from "@/lib/store/slices/editorialApi";
import {
  EditorialSchemaSchema,
  type EditorialData,
  type EditorialDataItem,
} from "@isardsat/editorial-common";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps, ReactNode } from "react";
import { Provider } from "react-redux";
import { createMemoryRouter, MemoryRouter, RouterProvider } from "react-router";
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
      openOffers: {
        type: "multiselect",
        displayName: "Open offers",
        choicesFixed: ["$jobOffers"],
        optional: true,
      },
      featuredOffer: {
        type: "select",
        displayName: "Featured offer",
        choicesFixed: ["$jobOffers"],
        optional: true,
      },
    },
  },
  contact: {
    displayName: "Contact",
    singleton: true,
    fields: {
      offer: {
        type: "select",
        displayName: "Offer",
        choicesFixed: ["$jobOffers"],
        optional: true,
      },
    },
  },
  page: {
    displayName: "Page",
    fields: {
      content: {
        type: "blocks",
        displayName: "Content",
        optional: true,
        blocks: {
          offer: {
            displayName: "Offer",
            fields: {
              offer: {
                type: "select",
                displayName: "Offer",
                choicesFixed: ["$jobOffers"],
              },
            },
          },
        },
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

const data: EditorialData = {
  jobOffers: {
    dev: item("dev", { title: "Developer" }),
    design: item("design", { title: "Designer" }),
  },
  about: {
    default: item("default", { openOffers: ["dev"], featuredOffer: "dev" }),
  },
  contact: { default: item("default", { offer: "dev" }) },
  page: {
    careers: item("careers", {
      content: [{ _block: "offer", offer: "dev" }],
    }),
    home: item("home", {
      content: [{ _block: "offer", offer: "dev" }],
    }),
  },
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function renderAt(path: string, element: ReactNode) {
  const store = createStore();
  // Seed the API cache so nothing is fetched on render
  await store.dispatch(
    editorialApi.util.upsertQueryData("getData", undefined, data),
  );
  await store.dispatch(
    editorialApi.util.upsertQueryData("getSchema", undefined, schema),
  );
  await store.dispatch(
    editorialApi.util.upsertQueryData(
      "getSchemaType",
      "jobOffers",
      schema.jobOffers,
    ),
  );

  const router = createMemoryRouter([{ path, element }], {
    initialEntries: [path],
  });
  render(
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>,
  );
  return userEvent.setup();
}

/** Text of each line of the list */
const usageLines = (container: HTMLElement) =>
  within(container)
    .getAllByRole("listitem")
    .map((line) => line.textContent);

const expectedLines = [
  "About (Open offers, Featured offer) · Contact",
  "Page: careers · home",
];

const renderJobOffer = async (id: string) => {
  stubApi(data.jobOffers[id]);
  await renderAt(
    `/admin/dashboard/jobOffers/${id}`,
    <ItemForm
      itemType="jobOffers"
      fields={schema.jobOffers.fields}
      data={data.jobOffers[id]}
    />,
  );
  await screen.findByRole("button", { name: "Save" });
};

describe("used in", () => {
  it("lists the places where an item is used, with links", async () => {
    await renderJobOffer("dev");

    const usedIn = screen.getByRole("region", { name: "Used in" });
    // Counted once per item, however many of its fields use it
    expect(within(usedIn).getByText("Used in 4 places:")).toBeTruthy();
    // Short lists can't be collapsed
    expect(within(usedIn).queryByRole("button")).toBeNull();

    // Grouped by collection, with the fields only when there are several
    expect(usageLines(usedIn)).toEqual(expectedLines);

    const links = within(usedIn).getAllByRole("link");
    expect(
      links.map((link) => [
        link.textContent,
        link.getAttribute("href"),
        link.getAttribute("title"),
      ]),
    ).toEqual([
      [
        "About (Open offers, Featured offer)",
        "/admin/dashboard/about/default#openOffers",
        "Open offers, Featured offer",
      ],
      ["Contact", "/admin/dashboard/contact/default#offer", "Offer"],
      ["careers", "/admin/dashboard/page/careers#content", "Content › Offer"],
      ["home", "/admin/dashboard/page/home#content", "Content › Offer"],
    ]);
  });

  it("says when an item is not used", async () => {
    await renderJobOffer("design");

    expect(screen.getByText("Not used anywhere yet.")).toBeTruthy();
  });

  it("is hidden for types that nothing references", async () => {
    stubApi(data.page.careers);
    await renderAt(
      "/admin/dashboard/page/careers",
      <ItemForm
        itemType="page"
        fields={schema.page.fields}
        data={data.page.careers}
      />,
    );
    await screen.findByRole("button", { name: "Save" });

    expect(screen.queryByRole("region", { name: "Used in" })).toBeNull();
  });
});

describe("used in, when used in many places", () => {
  const usage = (type: string, id: string) =>
    ({
      type,
      id,
      typeDisplayName: type,
      isSingleton: false,
      fieldKey: "impacts",
      fieldLabel: "Impacts",
      path: `/admin/dashboard/${type}/${id}#impacts`,
    }) as ReferenceUsage;

  it("can be collapsed when it has more than 3 rows", async () => {
    const usages = ["sector", "page", "post", "team"].map((type) =>
      usage(type, "a"),
    );
    render(
      <MemoryRouter>
        <ReferenceUsages usages={usages} />
      </MemoryRouter>,
    );
    const user = userEvent.setup();

    // Starts open
    const toggle = screen.getByRole("button", { name: "Used in 4 places" });
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getAllByRole("listitem")).toHaveLength(4);

    await user.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("listitem")).toBeNull();
  });
});

describe("used in, on the collection page", () => {
  it("lists the places where any item of the collection is used", async () => {
    stubApi(data.jobOffers.dev);
    const props = {
      params: { collectionId: "jobOffers" },
    } as unknown as ComponentProps<typeof CollectionsList>;
    await renderAt(
      "/admin/dashboard/jobOffers",
      <CollectionsList {...props} />,
    );

    const usedIn = await screen.findByRole("region", { name: "Used in" });
    expect(usageLines(usedIn)).toEqual(expectedLines);

    // Placed between the title and the table
    const heading = screen.getByRole("heading", { name: "Job offers" });
    // The table is made of divs, so it has no table role
    const table = document.querySelector('[data-slot="table"]')!;
    expect(
      heading.compareDocumentPosition(usedIn) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      usedIn.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});

describe("deleting a used item", () => {
  const renderTable = async () => {
    const api = stubApi(data.jobOffers.dev, (request) => {
      const { pathname } = new URL(request.url);
      if (request.method === "DELETE") return Response.json(true);
      if (pathname.endsWith("/data")) return Response.json(data);
    });
    const user = await renderAt(
      "/admin/dashboard/jobOffers",
      <SchemaTable itemType="jobOffers" />,
    );
    return { api, user };
  };

  const startDelete = async (
    user: ReturnType<typeof userEvent.setup>,
    id: string,
  ) => {
    const row = (await screen.findByText(id)).closest("a")!;
    await user.click(within(row).getByRole("button", { name: "Delete entry" }));
  };

  it("warns where it is used before deleting it", async () => {
    const { api, user } = await renderTable();
    await startDelete(user, "dev");

    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText(/used in 4 places/)).toBeTruthy();
    expect(usageLines(dialog)).toEqual(expectedLines);

    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(
      api.writes().map((request) => [request.method, request.url]),
    ).toEqual([["DELETE", expect.stringContaining("/data/jobOffers/dev")]]);
  });

  it("can be cancelled", async () => {
    const { api, user } = await renderTable();
    await startDelete(user, "dev");

    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(api.writes()).toEqual([]);
  });

  it("keeps the inline confirmation for unused items", async () => {
    const { user } = await renderTable();
    await startDelete(user, "design");

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Confirm delete" })).toBeTruthy();
  });
});
