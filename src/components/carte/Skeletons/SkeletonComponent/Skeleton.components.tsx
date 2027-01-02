/**
 * Bloc gris du chargement, traversé par un reflet (`before`). `className` donne la taille et l'arrondi ; pour le placer,
 * l'entourer d'un élément en `absolute` (le reflet et le second fond se calent sur ce bloc, qui reste en `relative`).
 * Le second fond (`after`), de la même couleur, adoucit moins les coins arrondis : sans lui, leur bord change de teinte.
 */
export function SkeletonComponents({ className }: { className: string }) {
	return (
		<div
			className={`pointer-events-none relative overflow-hidden bg-zinc-200 before:absolute before:inset-0 before:-translate-x-full before:animate-shimmer before:border-t before:border-zinc-300/30 before:bg-gradient-to-r before:from-transparent before:via-zinc-300 before:to-transparent after:absolute after:inset-0 after:-z-10 after:bg-zinc-200 ${className}`}
		/>
	)
}
