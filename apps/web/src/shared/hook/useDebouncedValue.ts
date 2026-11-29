import { useEffect, useState } from "react";

/**
 * La valeur, une fois qu'elle a cessé de changer pendant `delayMs`. Pour une recherche qui part à
 * l'API (#201) : une requête par mot tapé, pas une par touche.
 *
 * La première valeur est rendue telle quelle : rien n'a encore été tapé, il n'y a rien à attendre.
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return settled;
}
