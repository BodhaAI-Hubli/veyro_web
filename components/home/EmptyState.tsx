import { EmptyState as BaseEmptyState } from "@/components/ui";

type Props = {
  title?: string;
  message?: string;
  onReset?: () => void;
};

export default function EmptyState({
  title = "No videos found",
  message = "Try another category or search for a different creator.",
  onReset,
}: Props) {
  return (
    <BaseEmptyState
      title={title}
      message={message}
      actionLabel="Clear filters"
      onAction={onReset}
    />
  );
}
