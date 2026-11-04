'use client'
import { useStore } from 'zustand'
import { chapitres } from '@/lib/gestion/tutoriel/chapitres'
import { lancerChapitre, lancerParcours, reinitialiserTutoriel, storeTutoriel } from '@/lib/gestion/tutoriel/store'

/** Durée indicative d'un chapitre (une quinzaine de secondes par bulle). */
const minutes = (nbEtapes: number) => Math.max(1, Math.round((nbEtapes * 15) / 60))

/** Page « Tutoriel » : présentation, progression, et les chapitres à lancer un par un. */
export default function PageTutorielComponent() {
	const charge = useStore(storeTutoriel, e => e.compte !== null)
	const termines = useStore(storeTutoriel, e => e.termines)
	const dernierTermine = useStore(storeTutoriel, e => e.dernierTermine)
	const total = chapitres.length
	const faits = chapitres.filter(c => termines.includes(c.id)).length
	const tousFaits = faits === total
	const pourcent = Math.round((faits / total) * 100)
	const boutonPrincipal = tousFaits ? 'Revoir le tutoriel' : faits > 0 ? 'Reprendre le tutoriel' : 'Voir le tutoriel'

	return (
		<div className="flex w-full max-w-5xl flex-col gap-8">
			<section
				aria-labelledby="titre-tutoriel"
				className="relative flex flex-col gap-6 overflow-hidden rounded-2xl bg-sky-950 p-6 text-white shadow-lg sm:p-8"
			>
				<i
					aria-hidden="true"
					className="fi fi-rr-graduation-cap pointer-events-none absolute -right-6 -top-8 flex text-[180px] text-white/5"
				></i>
				<div className="flex flex-col gap-3">
					<span className="text-xs font-medium uppercase tracking-widest text-sky-300">Tutoriel</span>
					<h1 id="titre-tutoriel" className="font-playpen_sans text-2xl font-bold leading-tight sm:text-3xl">
						Apprenez ForMenu pas à pas
					</h1>
					<p className="max-w-2xl text-sm leading-relaxed text-sky-100 sm:text-base">
						Des bulles apparaissent sur chaque partie de l&apos;admin : à quoi elle sert, comment s&apos;en servir. La
						visite passe d&apos;une page à l&apos;autre toute seule, et ne modifie jamais rien à votre place.
					</p>
				</div>
				<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
					<button
						type="button"
						onClick={lancerParcours}
						disabled={!charge}
						className="flex w-full items-center justify-center gap-2 rounded-lg bg-white px-5 py-3 font-medium text-sky-950 no-underline shadow transition hover:bg-sky-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-60 sm:w-auto"
					>
						<i aria-hidden="true" className="fi fi-rr-play flex text-sm"></i>
						{boutonPrincipal}
					</button>
					<div className="flex w-full flex-col gap-2 sm:max-w-xs">
						<div className="flex items-baseline justify-between text-sm">
							<span data-testid="progression-tutoriel">
								{faits} chapitre{faits > 1 ? 's' : ''} sur {total}
							</span>
							<span className="tabular-nums text-sky-300">{pourcent} %</span>
						</div>
						<div
							className="h-2 w-full overflow-hidden rounded-full bg-white/15"
							role="progressbar"
							aria-label="Chapitres terminés"
							aria-valuemin={0}
							aria-valuemax={total}
							aria-valuenow={faits}
						>
							<div
								className="h-full rounded-full bg-amber-300 motion-safe:transition-[width] motion-safe:duration-500"
								style={{ width: `${pourcent}%` }}
							/>
						</div>
					</div>
				</div>
			</section>

			{tousFaits && (
				<section
					aria-labelledby="titre-bravo"
					data-testid="felicitations-tutoriel"
					className="flex flex-col items-start gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-6 sm:flex-row sm:items-center"
				>
					<span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-amber-300 text-sky-950">
						<i aria-hidden="true" className="fi fi-rr-trophy flex text-2xl"></i>
					</span>
					<div className="flex min-w-0 flex-1 flex-col gap-1">
						<h2 id="titre-bravo" className="font-playpen_sans text-lg font-bold text-sky-950">
							Bravo, vous connaissez tout ForMenu
						</h2>
						<p className="text-sm text-slate-700">
							Les {total} chapitres sont terminés. Revoyez-en un quand vous voulez : ils restent ici.
						</p>
					</div>
				</section>
			)}

			<section aria-labelledby="titre-chapitres" className="flex flex-col gap-4">
				<div className="flex flex-wrap items-end justify-between gap-3">
					<h2 id="titre-chapitres" className="font-playpen_sans text-lg font-bold text-sky-950">
						Les chapitres
					</h2>
					<p className="text-sm text-slate-600">Chacun se lance seul, dans l&apos;ordre que vous voulez.</p>
				</div>
				<ol className="grid grid-cols-1 gap-4 lg:grid-cols-2">
					{chapitres.map((c, i) => {
						const fait = termines.includes(c.id)
						const recent = dernierTermine === c.id
						return (
							<li
								key={c.id}
								data-chapitre={c.id}
								data-termine={fait ? 'oui' : 'non'}
								className={`flex gap-4 rounded-xl border bg-white p-4 shadow-sm transition sm:p-5 ${
									recent ? 'border-amber-300 ring-2 ring-amber-200' : fait ? 'border-emerald-200' : 'border-sky-900/10'
								}`}
							>
								<span
									aria-hidden="true"
									className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-medium ${
										fait ? 'bg-emerald-600 text-white' : 'bg-sky-100 text-sky-900'
									}`}
								>
									{fait ? <i className="fi fi-rr-check flex"></i> : i + 1}
								</span>
								<div className="flex min-w-0 flex-1 flex-col gap-2">
									<div className="flex flex-wrap items-center gap-2">
										<h3 className="font-playpen_sans text-base font-bold text-sky-950">{c.titre}</h3>
										{fait && (
											<span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
												Terminé
											</span>
										)}
									</div>
									<p className="text-sm text-slate-600">{c.resume}</p>
									<div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
										<span className="flex items-center gap-1 text-xs text-slate-500">
											<i aria-hidden="true" className={`fi ${c.icone} flex`}></i>
											{c.etapes.length} étapes · {minutes(c.etapes.length)} min
										</span>
										<button
											type="button"
											onClick={() => lancerChapitre(c.id)}
											disabled={!charge}
											aria-label={`${fait ? 'Revoir' : 'Lancer'} le chapitre « ${c.titre} »`}
											className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-sm no-underline transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-700 disabled:opacity-60 ${
												fait
													? 'border border-sky-900/20 text-sky-900 hover:bg-sky-50'
													: 'bg-sky-900 text-white hover:bg-sky-700'
											}`}
										>
											<i aria-hidden="true" className={`fi ${fait ? 'fi-rr-refresh' : 'fi-rr-play'} flex text-xs`}></i>
											{fait ? 'Revoir' : 'Lancer'}
										</button>
									</div>
								</div>
							</li>
						)
					})}
				</ol>
			</section>

			<section className="flex flex-col gap-3 rounded-xl border border-sky-900/10 bg-white/80 p-5 text-sm text-slate-700 sm:flex-row sm:items-center sm:justify-between">
				<p className="flex items-center gap-2">
					<i aria-hidden="true" className="fi fi-rr-keyboard flex text-sky-900"></i>
					Pendant la visite : → suivant, ← précédent, Échap pour quitter.
				</p>
				{faits > 0 && (
					<button
						type="button"
						onClick={() => {
							if (window.confirm('Recommencer le tutoriel à zéro ? Les chapitres terminés ne seront plus cochés.')) {
								reinitialiserTutoriel()
							}
						}}
						className="self-start rounded-md px-2 py-1 text-sm text-slate-600 underline underline-offset-2 hover:text-sky-900 sm:self-auto"
					>
						Recommencer à zéro
					</button>
				)}
			</section>
		</div>
	)
}
