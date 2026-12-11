/** Full-page message for 404s and crashes: a small code, what happened, and where to go next. */
export function StatusPage({
  code,
  heading,
  children,
  actions,
}: {
  code: string;
  heading: string;
  children: React.ReactNode;
  actions: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-[560px] flex-col gap-4 px-4 py-12 lg:py-24">
      <p className="font-mono text-mono text-text-secondary">{code}</p>
      <h1 className="text-h1 font-semibold text-text-primary lg:text-display">{heading}</h1>
      <div className="text-body text-text-secondary">{children}</div>
      <div className="mt-2 flex flex-wrap gap-2">{actions}</div>
    </div>
  );
}
