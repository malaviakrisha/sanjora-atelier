import Link from "next/link";
import { OwnerContact } from "@/components/owner-contact";

// Local review only. Displaying a proposed remedy never authorizes a refund or credit.
export function PolicyDraft({topic}:{topic:string}) {
  if (process.env.APP_ENV !== "local") return null;
  if (topic === "contact") return <OwnerContact/>;
  if (!["shipping","returns","privacy"].includes(topic)) return null;
  return <article className="mt-6 max-w-2xl space-y-4 font-sans text-base leading-7">
    {topic === "shipping" && <>
      <h2 className="font-serif text-2xl">Delivery by the owner</h2>
      <p>We accept prepaid orders only. Delivery costs ₹50 below ₹500 and is free at ₹500 or more.
        We use the merchandise subtotal including GST before rounding.</p>
      <p>Follow delivery in My orders. You can cancel your whole order until the owner marks it Ready to Ship.
        There is no cancellation fee. If you have already paid, we initiate a full refund including delivery.</p>
      <Link className="underline" href="/shop/info/returns">Returns and exchanges</Link>
    </>}
    {topic === "returns" && <>
      <h2 className="font-serif text-2xl">Problems with your order</h2>
      <p>Report damage, missing items or an incorrect product within 48 hours of delivery.
        For damage or missing items, provide a continuous, unedited 360° video showing the parcel
        from breaking the seal through inspection. If you lack a video or notice a problem later,
        contact the owner for review.</p>
      <p>No return fee applies to a defective, damaged, missing or incorrect item, a cancellation
        or a delivery that never reached you.</p>
      <h2 className="font-serif text-2xl">If you change your mind</h2>
      <p>Contact the owner within 5 days of delivery for store credit valid for 6 months
        or one size or design exchange per order. Preference returns do not qualify for a cash refund.</p>
      <p>Eligible preference returns incur a ₹100 deduction for delivery and collection
        (₹50 each), even when the original delivery was free.</p>
      <p>Items must be unworn and unused with the original tags, anti-tarnish zip pouches and brand box intact.
        Earrings and nose pins are excluded from preference returns and exchanges.
        Please report damaged or incorrect items for review.</p>
      <p>These conditions do not limit your statutory rights.</p>
    </>}
    {topic === "privacy" && <>
      <h2 className="font-serif text-2xl">Delivery and payment information</h2>
      <p>We share the contact and address details needed for delivery with the owner, who delivers your order directly.</p>
      <p>Razorpay processes card and UPI details. Our store does not store your card or UPI credentials.
        We keep payment references, amounts and statuses to reconcile orders and refunds.</p>
      <h2 className="font-serif text-2xl">Your choices</h2>
      <p>Contact the owner to opt out of marketing. You can request profile deletion in My orders.
        We may need to retain order and invoice records for legal obligations or unresolved disputes.</p>
      <p>Pending review of the proposed eight-year retention period for orders and tax invoices.</p>
    </>}
    <Link className="inline-block underline" href="/shop/info/contact">Contact the owner</Link>
  </article>;
}
