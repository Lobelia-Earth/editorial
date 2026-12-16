import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import type { ReferenceUsage } from "@/hooks/use-reference";
import { cn } from "@/lib/utils";
import { ChevronDown } from "lucide-react";
import { Fragment, useState } from "react";
import { Link } from "react-router";

/** An item that uses the content, in one or more of its fields */
interface UsingItem {
  id: string;
  fieldLabels: string[];
  /** Path of the item, scrolled to the first field that uses the content */
  path: string;
}

/** Items of a type that use the content */
interface UsingType {
  type: string;
  displayName: string;
  isSingleton: boolean;
  items: UsingItem[];
}

/**
 * Groups the usages by type and then by item, keeping their order.
 */
function groupUsages(usages: ReferenceUsage[]) {
  const types = new Map<string, UsingType>();

  for (const usage of usages) {
    let usingType = types.get(usage.type);
    if (!usingType) {
      usingType = {
        type: usage.type,
        displayName: usage.typeDisplayName,
        isSingleton: usage.isSingleton,
        items: [],
      };
      types.set(usage.type, usingType);
    }

    const item = usingType.items.find(({ id }) => id === usage.id);
    if (item) {
      item.fieldLabels.push(usage.fieldLabel);
    } else {
      usingType.items.push({
        id: usage.id,
        fieldLabels: [usage.fieldLabel],
        path: usage.path,
      });
    }
  }

  const groups = [...types.values()];
  // Singletons are known by their name alone, so they share a line
  const singletons = groups
    .filter((group) => group.isSingleton)
    .map((group) => ({ ...group.items[0], label: group.displayName }));
  const collections = groups.filter((group) => !group.isSingleton);

  return {
    singletons,
    collections,
    /** Number of items that use the content */
    count: groups.reduce((total, group) => total + group.items.length, 0),
    rowCount: (singletons.length > 0 ? 1 : 0) + collections.length,
  };
}

/**
 * Number of items that use the content, each counted once however many of
 * its fields do.
 */
export const countUsingItems = (usages: ReferenceUsage[]) =>
  groupUsages(usages).count;

export const formatPlaces = (count: number) =>
  `${count} ${count === 1 ? "place" : "places"}`;

const UsingItemLink = ({ item, label }: { item: UsingItem; label: string }) => (
  // New tab, so unsaved changes in the current page are kept
  <Link
    to={item.path}
    target="_blank"
    rel="noreferrer"
    title={item.fieldLabels.join(", ")}
    className="text-foreground underline underline-offset-2 hover:text-primary"
  >
    {label}
    {/* The field only matters when the item uses the content in several */}
    {item.fieldLabels.length > 1 && ` (${item.fieldLabels.join(", ")})`}
  </Link>
);

const Separated = ({ children }: { children: React.ReactNode[] }) =>
  children.map((child, index) => (
    <Fragment key={index}>
      {index > 0 && <span className="text-muted-foreground"> · </span>}
      {child}
    </Fragment>
  ));

/**
 * Links to the items that use the content: singletons on one line, then a
 * line per collection.
 */
export function ReferenceUsageList({
  usages,
  className,
}: {
  usages: ReferenceUsage[];
  className?: string;
}) {
  const { singletons, collections } = groupUsages(usages);

  return (
    <ul className={cn("flex flex-col gap-1 text-sm", className)}>
      {singletons.length > 0 && (
        <li>
          <Separated>
            {singletons.map((item) => (
              <UsingItemLink key={item.id} item={item} label={item.label} />
            ))}
          </Separated>
        </li>
      )}
      {collections.map((group) => (
        <li key={group.type}>
          <span className="text-muted-foreground">{group.displayName}: </span>
          <Separated>
            {group.items.map((item) => (
              <UsingItemLink key={item.id} item={item} label={item.id} />
            ))}
          </Separated>
        </li>
      ))}
    </ul>
  );
}

/**
 * Tells editors where content is used, as given by useReferenceUsages or
 * useCollectionReferenceUsages. Long lists start open and can be collapsed.
 * Renders nothing when usages is null.
 */
/** Lists with more rows than this can be collapsed */
const COLLAPSIBLE_ROWS = 3;

export default function ReferenceUsages({
  usages,
  className,
}: {
  usages: ReferenceUsage[] | null;
  className?: string;
}) {
  const [open, setOpen] = useState(true);
  if (!usages) return null;

  const { count, rowCount } = groupUsages(usages);

  return (
    <section aria-label="Used in" className={cn("text-sm", className)}>
      {count === 0 ? (
        <p className="text-muted-foreground">Not used anywhere yet.</p>
      ) : rowCount <= COLLAPSIBLE_ROWS ? (
        <>
          <p className="text-muted-foreground">
            Used in {formatPlaces(count)}:
          </p>
          <ReferenceUsageList usages={usages} className="mt-1" />
        </>
      ) : (
        <Collapsible open={open} onOpenChange={setOpen}>
          <CollapsibleTrigger className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground">
            Used in {formatPlaces(count)}
            <ChevronDown
              size={14}
              className={cn("transition-transform", open && "rotate-180")}
            />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ReferenceUsageList usages={usages} className="mt-1" />
          </CollapsibleContent>
        </Collapsible>
      )}
    </section>
  );
}
