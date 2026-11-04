import { Button, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader, useDisclosure } from '@nextui-org/react'
import Image from 'next/image'
import ToggleDishComponent from '@/components/gestion/Toggle/ToggleDish.component'
import type { PlatEnEdition } from '@/lib/gestion/types'

/** Un plat de la carte, avec ses boutons de modification et de suppression. */
export function DishDetailsComponent({
	dish,
	onOpenModalEdit,
	setLastDishClicked,
	setIsAddMode,
	onOpendelete,
}: {
	dish: PlatEnEdition
	menuId?: number
	onOpenModalEdit: () => void
	setLastDishClicked: (dish: PlatEnEdition) => void
	setIsAddMode: (isAddMode: boolean) => void
	onOpendelete: (id: number | undefined) => void
}) {
	const { isOpen, onOpen, onOpenChange } = useDisclosure()
	const photo = dish.image?.formats?.thumbnail?.url ?? dish.image?.url ?? null

	return (
		<>
			<Modal isOpen={isOpen} onOpenChange={onOpenChange}>
				<ModalContent>
					{onClose => (
						<>
							<ModalHeader className="flex flex-col gap-1">Suppression du plat</ModalHeader>
							<ModalBody>
								<p>
									Voulez vous vraiment supprimer le plat ?
									<br />
									<span className={'font-bold italic'}>{dish.name}</span>
								</p>
								<p className={'italic text-gray-600'}>⚠️ Attention ! Cette action est irreversible ! ⚠️</p>
							</ModalBody>
							<ModalFooter>
								<Button color="primary" variant="light" onPress={onClose}>
									Annuler
								</Button>
								<Button color="danger" onPress={() => onOpendelete(dish.id)}>
									Supprimer
								</Button>
							</ModalFooter>
						</>
					)}
				</ModalContent>
			</Modal>
			<div
				key={dish.id}
				data-tuto="fiche-plat"
				className="flex w-full flex-wrap items-center gap-x-4 gap-y-3 rounded-lg bg-white p-4 shadow-md transition hover:shadow-lg sm:flex-nowrap sm:px-6"
			>
				{photo ? (
					// Photo du plat (miniature) ; l'icône générique seulement quand il n'en a pas.
					// biome-ignore lint/performance/noImgElement: média du restaurant (stockage local ou S3), dimensions variables
					<img
						src={photo}
						alt=""
						width={48}
						height={48}
						className="hidden h-12 w-12 shrink-0 rounded-md object-cover sm:block"
					/>
				) : (
					<Image src="/icons/food-tray.svg" alt="" width={48} height={48} className="hidden shrink-0 sm:block" />
				)}
				<div className="flex min-w-0 flex-1 basis-48 flex-col">
					<h4 className="break-words font-bold">{dish.name}</h4>
					{dish.description && <p className="line-clamp-2 text-sm font-light">{dish.description}</p>}
				</div>
				{typeof dish.price === 'number' && (
					<span className="whitespace-nowrap font-medium tabular-nums">
						{dish.price.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} €
					</span>
				)}
				<div className="ml-auto flex shrink-0 items-center gap-1">
					<span data-tuto="fiche-plat-interrupteur" className="flex">
						<ToggleDishComponent id={dish.id} activated={dish.activated} nom={dish.name} />
					</span>
					<Button
						isIconOnly
						variant="light"
						aria-label={`Modifier le plat ${dish.name ?? ''}`}
						data-tuto="fiche-plat-modifier"
						className="!no-underline"
						onPress={() => {
							onOpenModalEdit()
							setLastDishClicked(dish)
							setIsAddMode(false)
						}}
					>
						<i aria-hidden="true" className="fi fi-rr-pencil flex text-sky-900"></i>
					</Button>
					<Button
						isIconOnly
						variant="light"
						aria-label={`Supprimer le plat ${dish.name ?? ''}`}
						className="!no-underline"
						onPress={onOpen}
					>
						<i aria-hidden="true" className="fi fi-rr-trash flex text-red-600"></i>
					</Button>
				</div>
			</div>
		</>
	)
}
