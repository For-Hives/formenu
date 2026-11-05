import { Container } from '@/components/vitrine/tailwind-ui/Container'
import { Plan } from '@/components/vitrine/tailwind-ui/Plan'
import { SwirlyDoodle } from '@/components/vitrine/tailwind-ui/SwirlyDoodle'

export function Pricing() {
	return (
		<section id="pricing" aria-label="Tarifs" className="bg-slate-900 py-20 sm:py-32">
			<Container>
				<div className="md:text-center">
					<h2 className="font-display text-3xl tracking-tight text-white sm:text-4xl">
						<span className="relative whitespace-nowrap">
							<SwirlyDoodle className="absolute left-0 top-1/2 h-[1em] w-full fill-formenu-indigo-400" />
							<span className="relative">Un prix adapté,</span>
						</span>{' '}
						pour tous.
					</h2>
					<p className="mt-4 text-lg text-slate-400">
						Peu importe votre taille, nous avons un plan adapté à vos besoins.
					</p>
				</div>
				<div className="mt-16 grid max-w-2xl grid-cols-1 gap-y-10 sm:mx-auto lg:-mx-8 lg:max-w-none lg:grid-cols-3 xl:mx-0 xl:gap-x-8">
					{/*
					 * Chaque ligne a été vérifiée contre le code de la v2 (05/11/2026). Ce qui n'existe pas encore porte le
					 * badge « bientôt » ; aucune limite du nombre de cartes n'est appliquée (toutes les formules sont gratuites).
					 * Saisonnalité automatique : une carte n'est affichée que dans sa période (src/lib/carte/services/lecture.ts).
					 * « Support 24/7 » et « Conseil 100 % personnalisé par des experts » retirés (décision d'Andy, 05/11/2026) :
					 * intenables pour un produit gratuit ; l'aide réelle est le tutoriel intégré et contact@formenu.fr.
					 */}
					<Plan
						name="Commis"
						price="59,99 €"
						description="Pour les petits restaurants familiaux."
						href="/admin/inscription"
						features={[
							'Création de 3 menus personnalisés',
							'Personnalisation partielle avec les couleurs par défaut',
							'Désactivation des plats et des ingrédients à la volée',
							'Le client a accès au tri, à la recherche et au filtre des plats',
							'Le client peut voir les ingrédients des plats',
							'Le client peut voir les allergènes des plats',
						]}
					/>
					<Plan
						featured
						name="Second"
						price="99,99 €"
						description="Pour les restaurants qui veulent grandir."
						href="/admin/inscription"
						features={[
							"Tout ce qu'il y a dans le plan Commis",
							'Création de 10 menus personnalisés',
							'Personnalisation complète : couleurs par défaut, logo et images de fond',
							{ texte: 'Système de popularité sur vos plats (orientation des commandes clients)', bientot: true },
							'Tutoriel intégré pour mettre en place votre carte',
						]}
					/>
					<Plan
						name="Chef"
						price="199,99 €"
						description="Pour ceux qui veulent conquérir le monde."
						href="/admin/inscription"
						features={[
							"Tout ce qu'il y a dans le plan Second",
							'Création illimitée de menus personnalisés',
							'Saisonnalité manuelle des menus, pour les fêtes et les événements spéciaux',
							'Saisonnalité automatique des menus, selon leurs dates',
							{ texte: 'Accès aux thèmes premium', bientot: true },
							{ texte: 'Analyse des ventes', bientot: true },
							{ texte: 'Chatbot pour conseiller les clients', bientot: true },
							{ texte: 'Statistiques poussées sur les comportements des clients', bientot: true },
						]}
					/>
				</div>
			</Container>
		</section>
	)
}
