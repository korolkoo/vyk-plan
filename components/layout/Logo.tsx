import React from "react";
import Link from "next/link";

export interface LogoProps {
  size?: "sm" | "md" | "lg";
  withLink?: boolean;
  className?: string;
}

const LOGO_PATH =
  "M56 352H126Q152 353 162 379L189 459L146 553ZM281 352H353L259 556Q249 578 225 579H152L247 376Q258 353 281 352ZM368 352H438Q464 353 474 379L501 459L458 553ZM593 352H664L527 650Q517 670 493 671H420L559 376Q570 353 593 352ZM680 352H737Q760 354 763 380V548Q760 577 737 579L680 580ZM868 352H966L859 468L966 580H868Q855 579 842 569L781 501Q758 467 776 443L842 367Q855 354 868 352Z";

/** Logo vyk. A cor acompanha o tema: azul no claro, creme no escuro. */
export function Logo({ size = "md", withLink = true, className = "" }: LogoProps) {
  const sizeStyles = { sm: "h-5", md: "h-7", lg: "h-12" }[size];

  const content = (
    <svg
      viewBox="56 352 910 320"
      role="img"
      aria-label="vyk"
      className={`w-auto text-navy dark:text-alice ${sizeStyles} ${className}`.trim()}
    >
      <path fill="currentColor" d={LOGO_PATH} />
    </svg>
  );

  if (!withLink) return content;

  return (
    <Link href="/" className="inline-flex rounded-md" aria-label="vyk - Ir para o início">
      {content}
    </Link>
  );
}
