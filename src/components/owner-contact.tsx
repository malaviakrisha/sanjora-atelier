import "server-only";

// Public business contact only. Never fall back to a profile or MFA phone.
export function OwnerContact() {
  const phone = process.env.OWNER_PUBLIC_WHATSAPP_NUMBER?.trim();
  if (!phone || !/^\+[1-9]\d{7,14}$/.test(phone)) return null;
  return <p className="my-3 font-sans text-sm">Owner support on WhatsApp <bdi className="select-all font-medium">{phone}</bdi></p>;
}
