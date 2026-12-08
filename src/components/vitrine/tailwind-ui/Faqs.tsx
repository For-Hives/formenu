import { Container } from '@/components/vitrine/tailwind-ui/Container'

const faqs = [
	[
		{
			question: 'C’est vraiment gratuit\u00A0?',
			answer:
				'Oui\u00A0: pas d’abonnement, pas de formule payante, pas de carte bancaire. Créez votre compte, faites votre carte ' +
				'et imprimez son QR code, c’est tout. En contrepartie, le service est fourni tel quel, sans garantie.',
		},
		{
			question: 'Et si mes clients ne veulent pas utiliser l’application\u00A0?',
			answer:
				"Aucun souci, vous pouvez garder un menu papier pour ces clients. L'impression de vos menus en un clic " +
				'depuis ForMenu arrive bientôt\u00A0!',
		},
		{
			question: "Oui, mais comment je fais pour garder l'âme de mon restaurant\u00A0? Mon identité visuelle\u00A0?",
			answer:
				'Tout a été pensé pour que vous puissiez garder votre identité visuelle. Vous pouvez choisir' +
				' la couleur de votre carte, votre logo et vos images de fond.',
		},
		{
			question: "Et si je n'ai aucune compétence pour utiliser mon identité visuelle\u00A0? Mes couleurs, etc.\u00A0?",
			answer:
				'Un tutoriel intégré vous guide pas à pas, et nous restons joignables par email\u00A0: vous ne serez pas seul\u00A0! Loin de là\u00A0!',
		},
	],
	[
		{
			question: 'Le code est-il ouvert\u00A0?',
			answer:
				'Oui, tout le code de ForMenu est open source, sous licence MIT, sur GitHub (For-Hives/formenu)\u00A0: vous pouvez ' +
				'le lire, l’héberger vous-même, le modifier et proposer vos améliorations.',
		},
		{
			question: "Légal\u00A0? Vous parlez de l'obligation de mentionner les allergènes\u00A0?",
			answer:
				'Eh oui\u00A0! En effet, la loi vous oblige à afficher les allergènes sur vos menus\u00A0: depuis le décret n°\u00A02015-447 du 17 avril 2015, ' +
				'les restaurateurs sont tenus d’indiquer les allergènes sur leurs menus. ForMenu vous permet de le faire facilement\u00A0!',
		},
		{
			question: 'Votre application est disponible sur téléphone, tablette et ordinateur\u00A0?',
			answer:
				"Oui, vous pouvez utiliser ForMenu sur tous vos appareils\u00A0! ForMenu est responsive et s'adapte à tous les écrans\u00A0!",
		},
		{
			question: 'ForMenu est utilisable partout\u00A0?',
			answer:
				'Oui, peu importe où vous êtes, vous pouvez utiliser ForMenu\u00A0! Que ce soit en France, en Belgique, en Suisse ou ailleurs\u00A0!',
		},
	],
	[
		{
			question: "Qu'est-ce que ça m'apporte\u00A0?",
			answer:
				"La possibilité de proposer une expérience unique à vos clients\u00A0! De gagner du temps, et donc de l'argent. Et bientôt, d'avoir une visibilité sur vos ventes\u00A0!",
		},
		{
			question: 'Sur mes ventes\u00A0?',
			answer:
				"Eh oui, c'est prévu\u00A0: bientôt, vous pourrez savoir quels sont vos plats les plus vus et les plus commandés\u00A0!",
		},
		{
			question: "Et s'il manque une fonctionnalité qui me serait utile\u00A0?",
			answer:
				"Nous sommes à votre écoute, n'hésitez pas à nous contacter pour nous faire part de vos idées\u00A0! Vous pouvez aussi " +
				'ouvrir une issue ou proposer une pull request sur GitHub.',
		},
		{
			question: 'Et en termes de RGPD\u00A0?',
			answer:
				// Même formulation que les mentions légales (src/app/(vitrine)/mentions-legales/page.tsx), qui listent les sous-traitants.
				"Toutes les données sont stockées en Europe\u00A0: l'application et sa base de données sur un serveur en Allemagne, " +
				"les images en Europe de l'Ouest. Elles ne sont ni revendues ni utilisées à des fins commerciales, et ne sont pas " +
				'transmises à des tiers en dehors de nos sous-traitants techniques (hébergement, stockage des images, envoi des ' +
				'emails, voir les mentions légales). Vous pouvez à tout moment supprimer vos données ou demander à les récupérer.',
		},
	],
]

export function Faqs() {
	return (
		<section id="faq" aria-labelledby="faq-title" className="relative overflow-hidden bg-slate-50 py-20 sm:py-32">
			<Container className="relative">
				<div className="mx-auto max-w-2xl lg:mx-0">
					<h2 id="faq-title" className="font-display text-3xl tracking-tight text-slate-900 sm:text-4xl">
						Les questions les plus fréquentes
					</h2>
					<p className="mt-4 text-lg tracking-tight text-slate-700">
						Si la question que vous vous posez {"n'est"} pas dans la liste, n&apos;hésitez pas à nous contacter&nbsp;!
					</p>
				</div>
				<ul role="list" className="mx-auto mt-16 grid max-w-2xl grid-cols-1 gap-8 lg:max-w-none lg:grid-cols-3">
					{faqs.map((column, columnIndex) => (
						<li key={columnIndex}>
							<ul role="list" className="flex flex-col gap-y-8">
								{column.map((faq, faqIndex) => (
									<li key={faqIndex}>
										<h3 className="font-display text-lg leading-7 text-slate-900">{faq.question}</h3>
										<p className="mt-4 text-sm text-slate-700">{faq.answer}</p>
									</li>
								))}
							</ul>
						</li>
					))}
				</ul>
			</Container>
		</section>
	)
}
