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
import { type ChangeEvent, type Key, useCallback, useMemo, useRef, useState } from 'react'
import ConfirmationModal, { type CommandesConfirmation } from '@/components/gestion/ConfirmationModal.component'
import { DeleteIcon } from '@/components/gestion/IconsJSX/DeleteIcon'
import { EditIcon } from '@/components/gestion/IconsJSX/EditIcon'
import { columnsIngredients } from '@/components/gestion/Ingredients/data'
import {
	type CommandesModaleIngredient,
	IngredientsModal,
} from '@/components/gestion/Ingredients/IngredientsModal/IngredientsModal.component'
import { deleteIngredient } from '@/lib/gestion/services/ingredients/deleteIngredient'
import type { IngredientStrapi } from '@/lib/gestion/types'
import { SearchIcon } from '../IconsJSX/SearchIcon'

const INITIAL_VISIBLE_COLUMNS = ['id', 'name', 'activated', 'available_date_start', 'available_date_end', 'actions']

export function IngredientsTableComponent({
	ingredientsBase,
	session,
}: {
	ingredientsBase: IngredientStrapi[]
	session: unknown
}) {
	const modalRef = useRef<CommandesModaleIngredient>(null)

	const handleEditIngredient = useCallback((ingredient: IngredientStrapi) => {
		modalRef?.current?.openModalWithIngredient(ingredient)
	}, [])

	const [ingredients, setIngredients] = useState(ingredientsBase)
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

	const [_ingredientToEdit, _setIngredientToEdit] = useState<IngredientStrapi | null>(null)

	const headerColumns = useMemo(() => {
		if (visibleColumns === 'all') return columnsIngredients

		return columnsIngredients.filter(column => Array.from(visibleColumns).includes(column.uid))
	}, [visibleColumns])

	const filteredItems = useMemo(() => {
		let filteredIngredients = [...ingredients]

		if (hasSearchFilter) {
			filteredIngredients = filteredIngredients.filter(ingredient =>
				ingredient.name!.toLowerCase().includes(filterValue.toLowerCase())
			)
		}

		return filteredIngredients
	}, [ingredients, filterValue, hasSearchFilter])

	const pages = Math.ceil(filteredItems.length / rowsPerPage)

	const items = useMemo(() => {
		const start = (page - 1) * rowsPerPage
		const end = start + rowsPerPage

		return filteredItems.slice(start, end)
	}, [page, filteredItems, rowsPerPage])

	const sortedItems = useMemo(() => {
		return [...items].sort((a, b) => {
			const first = a[sortDescriptor.column as keyof IngredientStrapi] as string | number
			const second = b[sortDescriptor.column as keyof IngredientStrapi] as string | number
			const cmp = first < second ? -1 : first > second ? 1 : 0

			return sortDescriptor.direction === 'descending' ? -cmp : cmp
		})
	}, [sortDescriptor, items])

	const renderCell = useCallback(
		(ingredient: IngredientStrapi, columnKey: Key) => {
			const cellValue = ingredient[columnKey as keyof IngredientStrapi]

			switch (columnKey) {
				case 'id':
					return <div className="flex flex-col">{ingredient.id}</div>
				case 'name':
					return <div className="flex flex-col">{ingredient.name}</div>
				case 'available_date_start':
					return (
						<div className={`flex flex-col ${ingredient.available_date_start ? '' : 'italic opacity-75'}`}>
							{ingredient.available_date_start ? ingredient.available_date_start : 'Non défini'}
						</div>
					)
				case 'available_date_end':
					return (
						<div className={`flex flex-col ${ingredient.available_date_end ? '' : 'italic opacity-75'}`}>
							{ingredient.available_date_end ? ingredient.available_date_end : 'Non défini'}
						</div>
					)
				case 'activated':
					return (
						<div className="flex w-fit flex-col" data-tuto="ingredients-active">
							{ingredient.activated ? 'Oui' : 'Non'}
						</div>
					)
				case 'actions':
					return (
						<div className="relative flex w-fit items-center justify-start gap-2" data-tuto="ingredients-actions">
							{/* Boutons, comme dans le tableau des plats : atteignables et actionnables au clavier. */}
							<button
								type="button"
								title="Modifier l'ingrédient"
								aria-label={`Modifier l'ingrédient ${ingredient.name ?? ''}`}
								className="cursor-pointer rounded-sm text-lg text-default-400 outline-hidden hover:text-primary focus-visible:ring-2 focus-visible:ring-sky-700 active:opacity-50"
								onClick={() => handleEditIngredient(ingredient)}
							>
								<EditIcon />
							</button>
							<button
								type="button"
								title="Supprimer l'ingrédient"
								aria-label={`Supprimer l'ingrédient ${ingredient.name ?? ''}`}
								className="cursor-pointer rounded-sm text-lg text-danger outline-hidden hover:text-red-700 focus-visible:ring-2 focus-visible:ring-sky-700 active:opacity-50"
								onClick={() => handleDeleteClick(ingredient)}
							>
								<DeleteIcon />
							</button>
						</div>
					)
				default:
					return cellValue
			}
		},
		[handleEditIngredient]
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

	const onChangeIngredients = useCallback(
		(newIngredient: IngredientStrapi, isEdit: boolean) => {
			if (isEdit) {
				// edit ingredient
				const newIngredientsList = ingredients.map(ingredient => {
					if (ingredient.id === newIngredient.id) {
						return newIngredient
					}
					return ingredient
				})
				setIngredients(newIngredientsList)
			} else {
				// add new ingredients to the list
				const newIngredientsList = [...ingredients, newIngredient]
				setIngredients(newIngredientsList)
			}
		},
		[ingredients]
	)

	const topContent = useMemo(() => {
		return (
			<div className="flex flex-col gap-4">
				<div className="flex flex-wrap items-end justify-between gap-3">
					<Input
						data-tuto="ingredients-recherche"
						isClearable
						className="w-full sm:max-w-[44%]"
						placeholder="Rechercher un ingrédient..."
						startContent={<SearchIcon />}
						value={filterValue}
						onClear={() => onClear()}
						onValueChange={onSearchChange}
					/>
					<div className="flex gap-3" data-tuto="ingredients-ajout">
						<IngredientsModal ref={modalRef} session={session} onChangeIngredients={onChangeIngredients} />
					</div>
				</div>
				<div className="flex items-center justify-between">
					<span className="text-small text-default-400">Total : {ingredients.length} ingrédients</span>
					<label className="flex items-center text-small text-default-400">
						Éléments par page:
						<select
							className="bg-transparent text-small text-default-400 outline-hidden"
							onChange={onRowsPerPageChange}
						>
							<option value="15">15</option>
							<option value="30">30</option>
							<option value={ingredients.length}>{ingredients.length}</option>
						</select>
					</label>
				</div>
			</div>
		)
	}, [
		filterValue,
		onRowsPerPageChange,
		ingredients,
		onSearchChange,
		hasSearchFilter,
		onChangeIngredients,
		onClear,
		session,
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

	const [ingredientToDelete, setIngredientToDelete] = useState<IngredientStrapi | null>(null)

	const confirmationModalRef = useRef<CommandesConfirmation>(null)

	const handleDeleteClick = (ingredient: IngredientStrapi) => {
		setIngredientToDelete(ingredient)
		confirmationModalRef?.current?.open()
	}

	const handleDeleteConfirmed = () => {
		if (ingredientToDelete) {
			deleteIngredient(ingredientToDelete.id, session).then(() => {
				const newIngredientsList = ingredients.filter(ingredient => ingredient.id !== ingredientToDelete.id)
				setIngredients(newIngredientsList)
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
			<div className="w-full min-w-0" data-tuto="ingredients-tableau">
				<Table
					aria-label="Tableau des ingrédients"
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
					<TableBody emptyContent={'Aucun ingrédient trouvé'} items={sortedItems}>
						{item => (
							<TableRow key={item.id}>{columnKey => <TableCell>{renderCell(item, columnKey)}</TableCell>}</TableRow>
						)}
					</TableBody>
				</Table>
			</div>
		</>
	)
}
