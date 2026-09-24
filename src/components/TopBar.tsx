/** Slim announcement strip above the header; renders nothing until the owner fills in the text. */
export function TopBar({ text }: { text: string }) {
  if (!text.trim()) return null;
  return <div className="bg-cocoa px-4 py-1.5 text-center text-xs text-cream">{text}</div>;
}
