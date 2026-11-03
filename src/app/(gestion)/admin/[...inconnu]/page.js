import { notFound } from 'next/navigation'

// Toute adresse inconnue sous /admin : la page 404 de l'admin (ancien not-found.js), dans son layout.
export default function Inconnue() {
	notFound()
}
