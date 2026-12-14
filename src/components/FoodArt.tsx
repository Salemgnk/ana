import type { MenuCategory } from '../types';

/** Emblème bouffe du kiosque : sandwich + verre de bissap + flamme piment. */
export function KioskFoodStamp({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 84"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Verre de Bissap */}
      <path
        d="M78 24h26l-4 48H82l-4-48z"
        fill="#8C1239"
        stroke="#1B1210"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path
        d="M75 24h32"
        stroke="#1B1210"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      {/* Paille */}
      <path
        d="M93 24l6-14h7"
        stroke="#1B1210"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Glaçons */}
      <rect
        x="84"
        y="34"
        width="8"
        height="8"
        rx="1.5"
        transform="rotate(-12 84 34)"
        fill="#FFF3CF"
        stroke="#1B1210"
        strokeWidth="2"
      />
      {/* Pain / Sandwich */}
      <g transform="rotate(-6 40 50)">
        <rect
          x="10"
          y="34"
          width="60"
          height="30"
          rx="15"
          fill="#FFF3CF"
          stroke="#1B1210"
          strokeWidth="3.5"
        />
        {/* Garniture verte + piment */}
        <path
          d="M14 49c6-4 12 4 18 0s12 4 18 0 10 3 16 0"
          stroke="#0F7B55"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M16 54h48"
          stroke="#EE4316"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        {/* Entailles du pain */}
        <path
          d="M26 39l6 5M40 38l6 5M54 39l5 5"
          stroke="#1B1210"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

/** Icône de catégorie ou d'article selon le type de plat/boisson. */
export function CategoryFoodIcon({
  category,
  className = 'h-5 w-5',
}: {
  category: MenuCategory;
  className?: string;
}) {
  if (category === 'jus') {
    return (
      <svg viewBox="0 0 28 28" fill="none" aria-hidden="true" className={className}>
        <path
          d="M7 9h14l-2 15H9L7 9z"
          fill="#8C1239"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="M15 9l2.5-5H21"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M6 9h16"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  const fill = category === 'pain-sucre' ? '#FFC52E' : '#FFF3CF';
  return (
    <svg viewBox="0 0 28 28" fill="none" aria-hidden="true" className={className}>
      <rect
        x="3"
        y="8"
        width="22"
        height="13"
        rx="6.5"
        fill={fill}
        stroke="currentColor"
        strokeWidth="2.2"
      />
      <path
        d="M5.5 14.5c2.5-1.5 4.5 1.5 7 0s4.5 1.5 7 0 2.5 1 3.5 0"
        stroke="#0F7B55"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M9 10.5l2 2M14 10.5l2 2M19 10.5l2 2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Petite illustration spécifique pour chaque boisson. */
export function DrinkIllustration({
  name,
  className = 'h-9 w-9',
}: {
  name: string;
  className?: string;
}) {
  const lower = name.toLowerCase();

  // Café / Café au lait : tasse fumante
  if (lower.includes('café') || lower.includes('cafe')) {
    const isMilk = lower.includes('lait');
    return (
      <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" className={className}>
        <path
          d="M14 9c0-2 2-3 2-5M20 9c0-2 2-3 2-5M26 9c0-2 2-3 2-5"
          stroke="#1B1210"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M8 14h20v12a8 8 0 0 1-8 8h-4a8 8 0 0 1-8-8V14z"
          fill={isMilk ? '#E8C39E' : '#6B3E26'}
          stroke="#1B1210"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M28 16h3.5a3.5 3.5 0 0 1 0 7H28"
          stroke="#1B1210"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // Tchakpalo : calebasse / verre ambré mousseux
  if (lower.includes('tchakpalo')) {
    return (
      <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" className={className}>
        <path
          d="M8 16h24c0 10-5 17-12 17S8 26 8 16z"
          fill="#D98A2B"
          stroke="#1B1210"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M9 16c2-3 5-3 7 0 2-3 6-3 8 0 2-3 5-3 7 0"
          fill="#FFF3CF"
          stroke="#1B1210"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  // Bissap (ou autre jus) : verre rubis avec paille
  return (
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" className={className}>
      <path
        d="M11 12h18l-2.5 22h-13L11 12z"
        fill="#8C1239"
        stroke="#1B1210"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M22 12l4-7h4"
        stroke="#1B1210"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect
        x="15"
        y="17"
        width="5"
        height="5"
        rx="1"
        transform="rotate(-12 15 17)"
        fill="#FFF3CF"
        stroke="#1B1210"
        strokeWidth="1.6"
      />
    </svg>
  );
}
