/** Google Maps embed for an address (no API key needed). Renders nothing without an address. */
export function MapEmbed({ address, title }: { address: string; title: string }) {
  if (!address.trim()) return null;
  return (
    <iframe
      title={title}
      src={`https://www.google.com/maps?q=${encodeURIComponent(address)}&output=embed`}
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
      className="h-72 w-full rounded-2xl border border-cocoa/10"
    />
  );
}
