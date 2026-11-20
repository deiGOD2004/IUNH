// Logo de IUHN: una persona (punto) sostenida por un abrazo (arco). Usa los colores del tema.
export default function Logo({ tamano = 28 }) {
  return (
    <svg className="logo" viewBox="0 0 40 40" width={tamano} height={tamano} aria-hidden="true" focusable="false">
      <rect width="40" height="40" rx="10" fill="var(--verde)" />
      <circle cx="20" cy="12.5" r="3.8" fill="var(--sobre-acento)" />
      <path d="M11 20.5c0 6.4 4 10.5 9 10.5s9-4.1 9-10.5" fill="none" stroke="var(--sobre-acento)" strokeWidth="3.8" strokeLinecap="round" />
    </svg>
  );
}
