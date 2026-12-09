/**
 * `import.meta.glob`, que Vite (donc Vitest) résout à la transformation — l'entrée de la suite
 * d'isolation s'en sert pour charger chaque domaine (#625), dans l'ordre qu'elle choisit (#815).
 * Ses types vivent dans `vite/client`, dont l'API ne dépend pas directement : seule la forme
 * utilisée est déclarée, celle du glob paresseux.
 */
interface ImportMeta {
  glob(pattern: string): Record<string, () => Promise<unknown>>;
}
