const phone = process.env.NEXT_PUBLIC_SUPPORT_PHONE;
const h = "section-title mt-6";

export default function Page() {
  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <h1 className="page-title">Help and policies</h1>
      <h2 className={h} id="support">Support</h2>
      {phone && <p>Call <a className="underline" href={`tel:+91${phone}`}>+91 {phone}</a>.</p>}
      <p>For a problem with an order, open it under Orders and report it there.</p>
      <h2 className={h} id="cancellation">Cancellation</h2>
      <p>You can cancel an order until the shop accepts it. After that, call the shop. The shop or Nukkora may cancel an order and will give a reason.</p>
      <h2 className={h} id="refunds">Refunds</h2>
      <p>You pay the shop directly by cash or UPI. Nukkora does not hold your money. If a refund is due, report it on the order. The shop returns the money to you and Nukkora records it.</p>
      <h2 className={h} id="privacy">Privacy</h2>
      <p>We keep your account details, name, mobile number, delivery address, location when you share it, and order history. The shop you order from sees your name, number, order, note and delivery location. Reviews you write are public.</p>
      <p>Our hosting and database providers process this information to run the service. To correct or delete your information, contact support.</p>
    </div>
  );
}
