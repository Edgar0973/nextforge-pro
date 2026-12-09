import Image from "next/image";
import Link from "next/link";

export function Brand({
  priority = false,
  linked = true,
}: {
  priority?: boolean;
  linked?: boolean;
}) {
  const content = (
    <>
      <Image src="/NFP_DRAMATIC.png" alt="" width={120} height={54}
        priority={priority} className="nf-brand-image" />
      <span className="nf-brand-name">NextForge <span>Pro</span></span>
    </>
  );
  return linked ? (
    <Link href="/" className="nf-brand" aria-label="NextForge Pro home">
      {content}
    </Link>
  ) : <div className="nf-brand">{content}</div>;
}
