import { cn } from "@/lib/utils";

export function CrownLogo({
  className,
  alt = "Team Bambarbola Crown",
}: {
  className?: string;
  alt?: string;
}) {
  return (
    <img
      src="/images/bambarbola-crown.png"
      alt={alt}
      className={cn("object-contain select-none", className)}
    />
  );
}
