import {
  useGetDataQuery,
  useGetSchemaQuery,
} from "@/lib/store/slices/editorialApi";
import type { SchemaField } from "@/lib/fieldUtils";
import { getChoicesReference } from "@isardsat/editorial-common";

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
    /** Path of a referenced item, or undefined if it doesn't exist */
    getItemPath: (id: string) =>
      items?.[id] ? `${DASHBOARD_PATH}/${referencedType}/${id}` : undefined,
  };
}

export type Reference = NonNullable<ReturnType<typeof useReference>>;
