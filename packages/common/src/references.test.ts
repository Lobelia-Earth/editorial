import { describe, expect, it } from "vitest";
import { findReferences, getReferenceFields } from "./references.js";
import { EditorialSchemaSchema } from "./schemas.js";
import type { EditorialData } from "./types.js";

const schema = EditorialSchemaSchema.parse({
  jobOffers: {
    displayName: "Job offers",
    fields: {
      title: { type: "string", displayName: "Title" },
      related: {
        type: "multiselect",
        displayName: "Related offers",
        choicesFixed: ["$jobOffers"],
        optional: true,
      },
    },
  },
  about: {
    displayName: "About",
    singleton: true,
    fields: {
      featuredOffer: {
        type: "select",
        displayName: "Featured offer",
        choicesFixed: ["$jobOffers"],
      },
      openOffers: {
        type: "multiselect",
        displayName: "Open offers",
        choicesFixed: ["$jobOffers"],
      },
      tags: {
        type: "multiselect",
        displayName: "Tags",
        choicesFixed: ["dev", "design"],
      },
    },
  },
  page: {
    displayName: "Page",
    fields: {
      content: {
        type: "blocks",
        displayName: "Content",
        blocks: {
          text: {
            displayName: "Text",
            fields: { body: { type: "markdown", displayName: "Body" } },
          },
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

const data = {
  jobOffers: {
    dev: { id: "dev" },
    design: { id: "design", related: ["dev"] },
  },
  about: {
    default: {
      id: "default",
      featuredOffer: "dev",
      openOffers: ["design", "dev"],
      tags: ["dev"],
    },
  },
  page: {
    home: {
      id: "home",
      content: [
        { _block: "text", body: "dev" },
        { _block: "offer", offer: "dev" },
        { _block: "offer", offer: "dev" },
      ],
    },
    careers: { id: "careers", content: [{ _block: "offer", offer: "design" }] },
  },
} as unknown as EditorialData;

const summarize = (usages: ReturnType<typeof findReferences>) =>
  usages.map(
    ({ type, id, fieldKey, block }) =>
      `${type}:${id}.${fieldKey}${block ? `.${block.type}.${block.fieldKey}` : ""}`,
  );

describe("getReferenceFields", () => {
  it("finds top-level and block fields referencing a type", () => {
    expect(
      getReferenceFields(schema, "jobOffers").map(
        ({ type, fieldKey, block }) =>
          `${type}.${fieldKey}${block ? `.${block.type}.${block.fieldKey}` : ""}`,
      ),
    ).toEqual([
      "jobOffers.related",
      "about.featuredOffer",
      "about.openOffers",
      "page.content.offer.offer",
    ]);
  });

  it("returns nothing for a type nobody references", () => {
    expect(getReferenceFields(schema, "page")).toEqual([]);
  });
});

describe("findReferences", () => {
  it("finds every place an item is used, once per field", () => {
    expect(summarize(findReferences(schema, data, "jobOffers", "dev"))).toEqual(
      [
        "jobOffers:design.related",
        "about:default.featuredOffer",
        "about:default.openOffers",
        "page:home.content.offer.offer",
      ],
    );
  });

  it("ignores fixed choices and other blocks with the same value", () => {
    const usages = findReferences(schema, data, "jobOffers", "design");
    expect(summarize(usages)).toEqual([
      "about:default.openOffers",
      "page:careers.content.offer.offer",
    ]);
  });

  it("finds the places that use any item when no id is given", () => {
    expect(summarize(findReferences(schema, data, "jobOffers"))).toEqual([
      "jobOffers:design.related",
      "about:default.featuredOffer",
      "about:default.openOffers",
      "page:home.content.offer.offer",
      "page:careers.content.offer.offer",
    ]);
  });

  it("returns nothing for an unused item", () => {
    expect(findReferences(schema, data, "jobOffers", "unused")).toEqual([]);
  });
});
