import {
  useGetDataQuery,
  useGetSchemaQuery,
} from "@/lib/store/slices/editorialApi";
import type { SchemaField } from "@/lib/fieldUtils";
import {
  findReferences,
  getChoicesReference,
  getReferenceFields,
  type EditorialReferenceUsage,
} from "@isardsat/editorial-common";
import { useMemo } from "react";

const DASHBOARD_PATH = "/admin/dashboard";

/**
 * Information about the collection a select/multiselect field takes its
 * choices from ($collection), or null if its choices are not a reference.
 */
export function useReference(field: SchemaField) {
  const referencedType = getChoicesReference(field.choicesFixed);
  // Other fields don't need the schema or data
  const skip = !referencedType;
  const { data: schema } = useGetSchemaQuery(undefined, { skip });
  const { data: allData } = useGetDataQuery(undefined, { skip });

  if (!referencedType) return null;

  const referencedSchema = schema?.[referencedType];
  const items = allData?.[referencedType];

  return {
    type: referencedType,
    /** Whether the schema has loaded and defines the referenced collection */
    isDefined: !schema || !!referencedSchema,
    displayName: referencedSchema?.displayName ?? referencedType,
    isSingleton: !!referencedSchema?.singleton,
    /** Number of items, or null while the data loads */
    itemCount: allData ? Object.keys(items ?? {}).length : null,
    collectionPath: referencedSchema?.singleton
      ? `${DASHBOARD_PATH}/${referencedType}/default`
      : `${DASHBOARD_PATH}/${referencedType}`,
    newItemPath: `${DASHBOARD_PATH}/${referencedType}/new`,
  };
}

export type Reference = NonNullable<ReturnType<typeof useReference>>;

export interface ReferenceUsage extends EditorialReferenceUsage {
  /** Display name of the type of the item that uses it */
  typeDisplayName: string;
  isSingleton: boolean;
  /** Field that uses it, e.g. "Content › Offer" for a field in a block */
  fieldLabel: string;
  /** Path of the item that uses it, scrolled to the field */
  path: string;
}

/**
 * Places where the item `id` of `type` is used by reference fields, or any of
 * its items if `id` is null. Null if no field of the schema can reference the
 * type, or while loading.
 */
function useUsages(
  type: string,
  id: string | null,
  skip: boolean,
): ReferenceUsage[] | null {
  const { data: schema } = useGetSchemaQuery();
  const { data: allData } = useGetDataQuery();

  return useMemo(() => {
    if (skip || !schema || !allData) return null;
    if (getReferenceFields(schema, type).length === 0) return null;

    return findReferences(schema, allData, type, id ?? undefined).map(
      (usage) => {
        const itemSchema = schema[usage.type];

        return {
          ...usage,
          typeDisplayName: itemSchema.displayName,
          isSingleton: !!itemSchema.singleton,
          fieldLabel: [
            usage.field.displayName,
            ...(usage.block ? [usage.block.displayName] : []),
          ].join(" › "),
          path: `${DASHBOARD_PATH}/${usage.type}/${usage.id}#${usage.fieldKey}`,
        };
      },
    );
  }, [schema, allData, type, id, skip]);
}

/**
 * Places where the item `id` of `type` is used. Null if no field of the
 * schema can reference the type, while loading, or without an id.
 */
export function useReferenceUsages(
  type: string,
  id: string | null | undefined,
) {
  return useUsages(type, id ?? null, !id);
}

/**
 * Places where any item of the collection `type` is used. Null if no field of
 * the schema can reference the type, or while loading.
 */
export function useCollectionReferenceUsages(type: string) {
  return useUsages(type, null, false);
}
