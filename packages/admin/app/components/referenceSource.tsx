import type { Reference } from "@/hooks/use-reference";
import { ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

const ReferenceLink = ({
  to,
  children,
  showIcon = true,
}: {
  to: string;
  children: ReactNode;
  showIcon?: boolean;
}) => (
  // New tab, so unsaved changes in the current form are kept
  <Link
    to={to}
    target="_blank"
    rel="noreferrer"
    className="inline-flex items-center gap-0.5 font-medium text-foreground underline underline-offset-2 hover:text-primary"
  >
    {children}
    {showIcon && <ExternalLink size={12} />}
  </Link>
);

/**
 * Tells editors which collection the choices of a referenced field come from,
 * with a link to it, or how to add items when it is empty.
 */
export default function ReferenceSource({
  reference,
}: {
  reference: Reference;
}) {
  if (!reference.isDefined) {
    return (
      <p className="text-xs text-destructive">
        Options should come from "{reference.type}", which is not defined in the
        schema.
      </p>
    );
  }

  const collectionLink = (
    <ReferenceLink to={reference.collectionPath} showIcon={false}>
      {reference.displayName}
    </ReferenceLink>
  );

  if (reference.itemCount === 0 && !reference.isSingleton) {
    return (
      <p className="text-xs text-muted-foreground">
        No items in {collectionLink} yet.{" "}
        <ReferenceLink to={reference.newItemPath}>Create one</ReferenceLink>
      </p>
    );
  }

  return (
    <p className="text-xs text-muted-foreground">
      Options from {collectionLink}
    </p>
  );
}
