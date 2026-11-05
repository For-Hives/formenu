import { Button } from '@nextui-org/react'
import Image from 'next/image'
import type { UseFormHandleSubmit } from 'react-hook-form'
import { toast } from 'react-toastify'
import { messageFormulairePlatInvalide } from '@/lib/gestion/formulairePlat'
import type { Option } from '@/lib/gestion/stores/menu.store'
import type { FormulairePlat } from '@/lib/gestion/types'

export function ModalFooterMainContentComponent({
	openAllergensUpdate,
	dietsFromStore,
	onClickDiet,
	isDietSelected,
	resetAll,
	onClose,
	handleSubmit,
	onSubmit,
}: {
	openAllergensUpdate: () => void
	dietsFromStore: Option[] | Record<string, never>
	onClickDiet: (dietName: string) => void
	isDietSelected: (dietName: string) => unknown
	resetAll: () => void
	onClose: () => void
	handleSubmit: UseFormHandleSubmit<FormulairePlat>
	onSubmit: (data: FormulairePlat) => void
	openCategoriesUpdate?: () => void
}) {
	return (
		<>
			<div className={'flex items-center gap-2'}>
				<Button
					color="primary"
					variant="flat"
					onPress={openAllergensUpdate}
					className={'no-underline'}
					startContent={<i className={`fi fi-br-wheat-slash icon-button`}></i>}
				>
					Modifier les allergènes
				</Button>
			</div>
			<div className={'grid grid-cols-3 gap-2'}>
				{(dietsFromStore as Option[]).map(diet => (
					<button
						key={diet.key}
						onClick={() => onClickDiet(diet.key)}
						className={`group relative flex flex-col items-center justify-center gap-2 rounded p-2 no-underline ${
							isDietSelected(diet.key) ? 'bg-slate-800' : 'bg-slate-50 opacity-65'
						}`}
					>
						<div className={`pointer-events-none flex flex-col items-center justify-center gap-2`}>
							<Image src={`/icons/diets/${diet.key}.svg`} width={30} height={30} alt={diet.key} />
						</div>
						<div
							className={`pointer-events-none max-w-[100px] text-center text-sm text-gray-800 ${
								isDietSelected(diet.key) ? '!text-white underline' : 'no-underline'
							} group-hover:underline`}
						>
							{diet.name}
						</div>
					</button>
				))}
			</div>
			<div className={'flex flex-wrap items-center gap-2 sm:gap-4'}>
				<Button
					color="danger"
					variant="flat"
					onPress={() => {
						// reset
						resetAll()
						// close
						onClose()
					}}
					className={'no-underline'}
					startContent={<i className={`fi fi-sr-arrow-left icon-button`}></i>}
				>
					Annuler & fermer
				</Button>
				<Button
					color="primary"
					onPress={() => {
						// Formulaire refusé : le dire près du bouton (le message sous le champ peut être hors de vue).
						handleSubmit(
							data => {
								onSubmit(data)
							},
							erreurs => {
								toast.error(messageFormulairePlatInvalide(erreurs), { toastId: 'plat-invalide' })
							}
						)()
					}}
					className={'no-underline'}
					startContent={<i className={`fi fi-sr-disk icon-button`}></i>}
				>
					Enregistrer & fermer
				</Button>
			</div>
		</>
	)
}
