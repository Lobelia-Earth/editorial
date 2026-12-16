import type { ReferenceUsage } from "@/hooks/use-reference";
import { cn } from "@/lib/utils";
import { Link } from "react-router";

/**
 * Links to the places where an item is used.
 */
export function ReferenceUsageList({
  usages,
  className,
}: {
  usages: ReferenceUsage[];
  className?: string;
}) {
  return (
    <ul className={cn("flex flex-col gap-1", className)}>
      {usages.map((usage) => (
        <li key={usage.label}>
          {/* New tab, so unsaved changes in the current page are kept */}
          <Link
            to={usage.path}
            target="_blank"
            rel="noreferrer"
            className="text-sm text-foreground underline underline-offset-2 hover:text-primary"
          >
            {usage.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * Tells editors where content is used, as given by useReferenceUsages or
 * useCollectionReferenceUsages. Renders nothing when usages is null.
 */
export default function ReferenceUsages({
  usages,
  className,
}: {
  usages: ReferenceUsage[] | null;
  className?: string;
}) {
  if (!usages) return null;

  return (
    <section
      aria-label="Used in"
      className={cn("flex flex-col gap-1", className)}
    >
      <p className="text-sm text-muted-foreground">
        {usages.length > 0
          ? `Used in ${usages.length} ${usages.length === 1 ? "place" : "places"}:`
          : "Not used anywhere yet."}
      </p>
      {usages.length > 0 && <ReferenceUsageList usages={usages} />}
    </section>
  );
}
