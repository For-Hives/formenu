'use client'

import {
	Button,
	Input,
	Pagination,
	type Selection,
	type SortDescriptor,
	Table,
	TableBody,
	TableCell,
	TableColumn,
	TableHeader,
	TableRow,
} from '@heroui/react'
import { type ChangeEvent, type Key, type ReactNode, useCallback, useMemo, useRef, useState } from 'react'
import ConfirmationModal, { type CommandesConfirmation } from '@/components/gestion/ConfirmationModal.component'
import { type CommandesModalePlat, DishesModal } from '@/components/gestion/Dish/DishModal/DishesModal.component'
import { columnsDish } from '@/components/gestion/Dish/Table/data'
import { DeleteIcon } from '@/components/gestion/IconsJSX/DeleteIcon'
import { EditIcon } from '@/components/gestion/IconsJSX/EditIcon'
import { deleteDish } from '@/lib/gestion/services/dish/deleteDish'
import type { Option } from '@/lib/gestion/stores/menu.store'
import type {
	AttributsCategorie,
	AttributsTypePlat,
	EntreeRest,
	IngredientStrapi,
	PlatEnEdition,
	PlatStrapi,
} from '@/lib/gestion/types'
import { formaterPrix } from '@/lib/prix'
import { SearchIcon } from '../../IconsJSX/SearchIcon'

/** Description d'un plat raccourcie pour le tableau ; un plat de l'ajout rapide n'en a pas (null). */
function tronquer(texte: string, max: number): string {
	return texte.length > max ? `${texte.substring(0, max)}...` : texte
}

const INITIAL_VISIBLE_COLUMNS = ['id', 'name', 'description', 'ingredients', 'price', 'actions']

export function DishTableComponent({
	dishBase,
	session,
	ingredients,
	typeDishes,
	diets,
	allergens,
	categories,
}: {
	dishBase: PlatStrapi[]
	session: unknown
	ingredients: IngredientStrapi[]
	typeDishes: EntreeRest<AttributsTypePlat>[] | undefined
	diets: Option[]
	allergens: Option[]
	categories: EntreeRest<AttributsCategorie>[] | undefined
}) {
	const modalRef = useRef<CommandesModalePlat>(null)

	const handleEditDish = useCallback((dish: PlatEnEdition) => {
		modalRef?.current?.openModalWithDish(dish)
	}, [])

	const [dish, setDish] = useState<PlatEnEdition[]>(dishBase)
	const [filterValue, setFilterValue] = useState('')
	const [selectedKeys, _setSelectedKeys] = useState<Selection>(new Set([]))

	const [visibleColumns, _setVisibleColumns] = useState<Selection>(new Set(INITIAL_VISIBLE_COLUMNS))
	const [rowsPerPage, setRowsPerPage] = useState(15)
	const [sortDescriptor, setSortDescriptor] = useState<SortDescriptor>({
		column: 'name',
		direction: 'ascending',
	})
	const [page, setPage] = useState(1)

	const hasSearchFilter = Boolean(filterValue)

	const [_dishToEdit, _setDishToEdit] = useState<PlatEnEdition | null>(null)

	const headerColumns = useMemo(() => {
		if (visibleColumns === 'all') return columnsDish

		return columnsDish.filter(column => Array.from(visibleColumns).includes(column.uid))
	}, [visibleColumns])

	const filteredItems = useMemo(() => {
		let filteredDish = [...(dish || [])]

		if (hasSearchFilter) {
			filteredDish = filteredDish.filter(dish => (dish.name ?? '').toLowerCase().includes(filterValue.toLowerCase()))
		}

		return filteredDish
	}, [dish, filterValue, hasSearchFilter])

	const pages = Math.ceil(filteredItems.length / rowsPerPage)

	const items = useMemo(() => {
		const start = (page - 1) * rowsPerPage
		const end = start + rowsPerPage

		return filteredItems.slice(start, end)
	}, [page, filteredItems, rowsPerPage])

	const sortedItems = useMemo(() => {
		return [...items].sort((a, b) => {
			const first = a[sortDescriptor.column as keyof PlatEnEdition] as string | number
			const second = b[sortDescriptor.column as keyof PlatEnEdition] as string | number
			const cmp = first < second ? -1 : first > second ? 1 : 0

			return sortDescriptor.direction === 'descending' ? -cmp : cmp
		})
	}, [sortDescriptor, items])

	const renderCell = useCallback(
		(dish: PlatEnEdition, columnKey: Key) => {
			const cellValue = dish[columnKey as keyof PlatEnEdition]

			switch (columnKey) {
				case 'id':
					return <div className="flex flex-col">{dish.id}</div>
				case 'name':
					return <div className="flex flex-col">{dish.name}</div>
				case 'description':
					return (
						<div className="flex flex-col">
							{tronquer(dish.description ?? '', 100) || <span className="opacity-60">—</span>}
						</div>
					)
				case 'ingredients':
					return <div className="flex flex-col">{dish.ingredients?.length ?? 'Aucun ingrédient'}</div>
				case 'price':
					return (
						<div className="">
							<span className={'italic'}>{typeof dish.price === 'number' ? formaterPrix(dish.price) : '—'}</span>
						</div>
					)

				case 'actions':
					return (
						<div className="relative flex w-fit items-center justify-start gap-2" data-tuto="plats-actions">
							{/* Boutons (des <span> dans la v1) : atteignables et actionnables au clavier. */}
							<button
								type="button"
								title="Modifier le plat"
								aria-label={`Modifier le plat ${dish.name ?? ''}`}
								className="cursor-pointer rounded-sm text-lg text-default-400 outline-hidden hover:text-primary focus-visible:ring-2 focus-visible:ring-sky-700 active:opacity-50"
								onClick={() => handleEditDish(dish)}
							>
								<EditIcon />
							</button>
							<button
								type="button"
								title="Supprimer le plat"
								aria-label={`Supprimer le plat ${dish.name ?? ''}`}
								className="cursor-pointer rounded-sm text-lg text-danger outline-hidden hover:text-red-700 focus-visible:ring-2 focus-visible:ring-sky-700 active:opacity-50"
								onClick={() => handleDeleteClick(dish)}
							>
								<DeleteIcon />
							</button>
						</div>
					)
				default:
					return cellValue as ReactNode
			}
		},
		[handleEditDish]
	)

	const onNextPage = useCallback(() => {
		if (page < pages) {
			setPage(page + 1)
		}
	}, [page, pages])

	const onPreviousPage = useCallback(() => {
		if (page > 1) {
			setPage(page - 1)
		}
	}, [page])

	const onRowsPerPageChange = useCallback((e: ChangeEvent<HTMLSelectElement>) => {
		setRowsPerPage(Number(e.target.value))
		setPage(1)
	}, [])

	const onSearchChange = useCallback((value: string) => {
		if (value) {
			setFilterValue(value)
			setPage(1)
		} else {
			setFilterValue('')
		}
	}, [])

	const onClear = useCallback(() => {
		setFilterValue('')
		setPage(1)
	}, [])

	const onChangeDish = useCallback(
		(newDish: PlatEnEdition, isEdit: boolean) => {
			if (isEdit) {
				// edit Dish
				const newDishList = dish.map(dishItem => {
					if (dishItem.id === newDish.id) {
						return newDish
					}
					return dishItem
				})
				setDish(newDishList)
			} else {
				// add new Dishs to the list
				const newDishList = [...dish, newDish]
				setDish(newDishList)
			}
		},
		[dish]
	)

	const topContent = useMemo(() => {
		return (
			<div className="flex flex-col gap-4">
				<div className="flex flex-wrap items-end justify-between gap-3">
					<Input
						data-tuto="plats-recherche"
						isClearable
						className="w-full sm:max-w-[44%]"
						placeholder="Rechercher un plat..."
						startContent={<SearchIcon />}
						value={filterValue}
						onClear={() => onClear()}
						onValueChange={onSearchChange}
					/>
					<div className="flex gap-3" data-tuto="plats-ajout">
						<DishesModal
							ref={modalRef}
							session={session}
							onChangeDishes={onChangeDish}
							ingredients={ingredients}
							typeDishes={typeDishes}
							diets={diets}
							allergens={allergens}
							categories={categories}
						/>
					</div>
				</div>
				<div className="flex items-center justify-between">
					<span className="text-small text-default-400">Total : {dish?.length ?? 0} plats</span>
					<label className="flex items-center text-small text-default-400">
						Éléments par page:
						<select
							className="bg-transparent text-small text-default-400 outline-hidden"
							onChange={onRowsPerPageChange}
						>
							<option value="15">15</option>
							<option value="30">30</option>
							<option value={dish?.length ?? 50}>{dish?.length ?? 50}</option>
						</select>
					</label>
				</div>
			</div>
		)
	}, [
		filterValue,
		onRowsPerPageChange,
		dish,
		onSearchChange,
		hasSearchFilter,
		allergens,
		categories,
		diets,
		ingredients,
		onChangeDish,
		onClear,
		session,
		typeDishes,
	])

	const bottomContent = useMemo(() => {
		return (
			<div className="flex items-center justify-between px-2 py-2">
				<span className="w-[30%]">&nbsp;</span>
				<Pagination isCompact showControls showShadow color="primary" page={page} total={pages} onChange={setPage} />
				<div className="hidden w-[30%] justify-end gap-2 sm:flex">
					<Button isDisabled={pages === 1} size="sm" variant="flat" onPress={onPreviousPage}>
						Précédent
					</Button>
					<Button isDisabled={pages === 1} size="sm" variant="flat" onPress={onNextPage}>
						Suivant
					</Button>
				</div>
			</div>
		)
	}, [selectedKeys, items.length, page, pages, hasSearchFilter, onNextPage, onPreviousPage])

	const [dishToDelete, setDishToDelete] = useState<PlatEnEdition | null>(null)

	const confirmationModalRef = useRef<CommandesConfirmation>(null)

	const handleDeleteClick = (Dish: PlatEnEdition) => {
		setDishToDelete(Dish)
		confirmationModalRef?.current?.open()
	}

	const handleDeleteConfirmed = () => {
		if (dishToDelete) {
			deleteDish(dishToDelete.id!, session).then(() => {
				const newDishList = dish.filter(dish => dish.id !== dishToDelete.id)
				setDish(newDishList)
			})
		}
	}

	return (
		<>
			<ConfirmationModal
				ref={confirmationModalRef}
				message={`Êtes-vous sûr de vouloir supprimer cet ingrédient ?`}
				onConfirm={handleDeleteConfirmed}
			/>
			<div className="w-full min-w-0" data-tuto="plats-tableau">
				<Table
					aria-label="Tableau des plats"
					isHeaderSticky
					bottomContent={bottomContent}
					bottomContentPlacement="outside"
					classNames={{
						wrapper: 'max-h-[75vh]',
					}}
					sortDescriptor={sortDescriptor}
					topContent={topContent}
					topContentPlacement="outside"
					onSortChange={setSortDescriptor}
				>
					<TableHeader columns={headerColumns}>
						{column => (
							<TableColumn key={column.uid} allowsSorting={column.sortable}>
								{column.name}
							</TableColumn>
						)}
					</TableHeader>
					<TableBody emptyContent={'Aucun plat trouvé'} items={sortedItems}>
						{item => (
							<TableRow key={item.id}>{columnKey => <TableCell>{renderCell(item, columnKey)}</TableCell>}</TableRow>
						)}
					</TableBody>
				</Table>
			</div>
		</>
	)
}
