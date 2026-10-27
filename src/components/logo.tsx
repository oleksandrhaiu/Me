export function Logo({ className = "text-4xl" }: { className?: string }) {
  return (
    <span className={`font-logo inline-block -skew-x-6 leading-none text-foreground ${className}`}>
      Me
    </span>
  );
}
