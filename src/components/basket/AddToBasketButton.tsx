'use client';

import { useState } from 'react';
import { useBasket } from './useBasket';

type Props = { item: { id: number; name: string; price: number }; labels: { add: string; added: string }; className?: string };

export function AddToBasketButton({ item, labels, className = '' }: Props) {
  const { add } = useBasket();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        add(item);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
      className={`rounded-full bg-cocoa px-5 py-2 text-sm font-semibold text-cream hover:bg-caramel-dark ${className}`}
    >
      {done ? labels.added : labels.add}
    </button>
  );
}
