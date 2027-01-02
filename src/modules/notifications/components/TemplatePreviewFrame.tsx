export function isHtmlTemplate(body: string | null | undefined): boolean {
  return Boolean(body && /<[a-z][\s\S]*>/i.test(body));
}

export function TemplatePreviewFrame({
  body,
  compact = false,
}: {
  body: string;
  compact?: boolean;
}) {
  if (isHtmlTemplate(body)) {
    return (
      <div
        className={`overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-default)] bg-white ${
          compact ? "h-44" : "h-[440px]"
        }`}
      >
        <iframe
          sandbox=""
          title="Email HTML preview"
          srcDoc={body}
          className={
            compact
              ? "h-[352px] w-[200%] origin-top-left scale-50 border-0 pointer-events-none"
              : "h-full w-full border-0"
          }
        />
      </div>
    );
  }

  return (
    <pre
      className={`whitespace-pre-wrap rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-muted)] p-3 text-xs leading-relaxed text-[var(--text-primary)] ${
        compact ? "line-clamp-5" : ""
      }`}
    >
      {body}
    </pre>
  );
}
