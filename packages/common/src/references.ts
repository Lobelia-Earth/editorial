import { getChoicesReference } from "./data-utils.js";
import type {
  EditorialData,
  EditorialSchema,
  EditorialSchemaItemField,
} from "./types.js";

/**
 * A select/multiselect field whose choices reference a collection, either at
 * the top level of an item or inside a block of a "blocks" field.
 */
export interface EditorialReferenceField {
  /** Type of the items that have the field */
  type: string;
  /** Top-level field: the reference field itself, or its blocks field */
  fieldKey: string;
  field: EditorialSchemaItemField;
  block?: {
    type: string;
    displayName: string;
    fieldKey: string;
    field: EditorialSchemaItemField;
  };
}

/** A place where an item is referenced */
export interface EditorialReferenceUsage extends EditorialReferenceField {
  /** Id of the item that references it */
  id: string;
}

const isReferenceTo = (field: EditorialSchemaItemField, targetType: string) =>
  (field.type === "select" || field.type === "multiselect") &&
  getChoicesReference(field.choicesFixed) === targetType;

/**
 * Whether a reference field value holds `id`, or any item without an `id`.
 */
const holdsId = (
  field: EditorialSchemaItemField,
  value: unknown,
  id: string | undefined,
) => {
  if (field.type === "select") {
    return id === undefined
      ? typeof value === "string" && !!value
      : value === id;
  }
  if (!Array.isArray(value)) return false;
  return id === undefined ? value.length > 0 : value.includes(id);
};

/**
 * Returns the fields of the schema whose choices reference `targetType`.
 */
export function getReferenceFields(
  schema: EditorialSchema,
  targetType: string,
): EditorialReferenceField[] {
  const referenceFields: EditorialReferenceField[] = [];

  for (const [type, itemSchema] of Object.entries(schema)) {
    for (const [fieldKey, field] of Object.entries(itemSchema.fields)) {
      if (isReferenceTo(field, targetType)) {
        referenceFields.push({ type, fieldKey, field });
        continue;
      }

      if (field.type !== "blocks") continue;

      for (const [blockType, block] of Object.entries(field.blocks ?? {})) {
        for (const [blockFieldKey, blockField] of Object.entries(
          block.fields,
        )) {
          if (!isReferenceTo(blockField, targetType)) continue;

          referenceFields.push({
            type,
            fieldKey,
            field,
            block: {
              type: blockType,
              displayName: block.displayName,
              fieldKey: blockFieldKey,
              field: blockField,
            },
          });
        }
      }
    }
  }

  return referenceFields;
}

/**
 * Returns the places where the item `targetId` of `targetType` is referenced,
 * or any of its items if `targetId` is omitted, one per field and item.
 * A blocks field counts once for each of its fields that references the item,
 * however many of its blocks do.
 */
export function findReferences(
  schema: EditorialSchema,
  data: EditorialData,
  targetType: string,
  targetId?: string,
): EditorialReferenceUsage[] {
  const usages: EditorialReferenceUsage[] = [];

  for (const referenceField of getReferenceFields(schema, targetType)) {
    const { type, fieldKey, block } = referenceField;

    for (const [id, item] of Object.entries(data[type] ?? {})) {
      const value = (item as Record<string, unknown>)[fieldKey];

      const isUsed = block
        ? Array.isArray(value) &&
          value.some(
            (blockValue) =>
              blockValue?._block === block.type &&
              holdsId(block.field, blockValue[block.fieldKey], targetId),
          )
        : holdsId(referenceField.field, value, targetId);

      if (isUsed) usages.push({ ...referenceField, id });
    }
  }

  return usages;
}
