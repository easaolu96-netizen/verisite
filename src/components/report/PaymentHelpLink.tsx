import { WHATSAPP_NUMBER } from "@/lib/site";

/** For a payment that went through but didn't unlock anything: WhatsApp with the reference already typed. */
export function PaymentHelpLink({ reference }: { reference: string }) {
  const text = `Hi, I paid on Verisite but it hasn't gone through. Payment reference: ${reference}`;
  return (
    <a
      href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`}
      target="_blank"
      rel="noopener noreferrer"
      className="font-semibold underline"
    >
      Message us on WhatsApp with your reference.
    </a>
  );
}
