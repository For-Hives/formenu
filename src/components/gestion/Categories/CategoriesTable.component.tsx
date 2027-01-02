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
import { type ChangeEvent, type Key, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
	CategoriesModal,
	type CommandesModaleCategorie,
} from '@/components/gestion/Categories/CategoriesModal/CategoriesModal.component'
import { columnsCategories } from '@/components/gestion/Categories/data'
import ConfirmationModal, { type CommandesConfirmation } from '@/components/gestion/ConfirmationModal.component'
import { DeleteIcon } from '@/components/gestion/IconsJSX/DeleteIcon'
import { EditIcon } from '@/components/gestion/IconsJSX/EditIcon'
import { deleteCategory } from '@/lib/gestion/services/categories/deleteCategory'
import type { CarteCourteStrapi, CategorieEnEdition, CategorieStrapi, PlatStrapi } from '@/lib/gestion/types'
import { SearchIcon } from '../IconsJSX/SearchIcon'

const INITIAL_VISIBLE_COLUMNS = ['id', 'name', 'order', 'depth', 'dishes', 'actions']

export function CategoriesTableComponent({
	categoriesBase,
	session,
	dishes,
	menus,
	categoriesFromParent,
}: {
	categoriesBase: CategorieStrapi[]
	session: unknown
	dishes: PlatStrapi[]
	menus: CarteCourteStrapi[]
	categoriesFromParent: CategorieStrapi[]
}) {
	const modalRef = useRef<CommandesModaleCategorie>(null)

	// Fix for HeroUI ResizeObserver SSR hydration issue
	const [mounted, setMounted] = useState(false)
	useEffect(() => {
		setMounted(true)
	}, [])

	const handleEditCategory = useCallback((category: CategorieEnEdition) => {
		modalRef?.current?.openModalWithCategory(category)
	}, [])

	const [categories, setCategories] = useState<CategorieEnEdition[]>(categoriesBase)
	const [filterValue, setFilterValue] = useState('')
	const [selectedKeys, _setSelectedKeys] = useState<Selection>(new Set([]))

	const [visibleColumns, _setVisibleColumns] = useState<Selection>(new Set(INITIAL_VISIBLE_COLUMNS))
	const [rowsPerPage, setRowsPerPage] = useState(15)
	const [sortDescriptor, setSortDescriptor] = useState<SortDescriptor>({
		column: 'depth',
		direction: 'ascending',
	})
	const [page, setPage] = useState(1)

	const hasSearchFilter = Boolean(filterValue)

	const [_categoryToEdit, _setCategoryToEdit] = useState<CategorieEnEdition | null>(null)

	const headerColumns = useMemo(() => {
		if (visibleColumns === 'all') return columnsCategories

		return columnsCategories.filter(column => Array.from(visibleColumns).includes(column.uid))
	}, [visibleColumns])

	const filteredItems = useMemo(() => {
		let filteredCategories = [...categories]

		if (hasSearchFilter) {
			filteredCategories = filteredCategories.filter(category =>
				category.name!.toLowerCase().includes(filterValue.toLowerCase())
			)
		}

		return filteredCategories
	}, [categories, filterValue, hasSearchFilter])

	const pages = Math.ceil(filteredItems.length / rowsPerPage)

	const items = useMemo(() => {
		const start = (page - 1) * rowsPerPage
		const end = start + rowsPerPage

		return filteredItems.slice(start, end)
	}, [page, filteredItems, rowsPerPage])

	const sortedItems = useMemo(() => {
		return [...items].sort((a, b) => {
			const first = a[sortDescriptor.column as keyof CategorieEnEdition] as string | number
			const second = b[sortDescriptor.column as keyof CategorieEnEdition] as string | number
			const cmp = first < second ? -1 : first > second ? 1 : 0

			return sortDescriptor.direction === 'descending' ? -cmp : cmp
		})
	}, [sortDescriptor, items])

	const renderCell = useCallback(
		(category: CategorieEnEdition, columnKey: Key) => {
			const cellValue = category[columnKey as keyof CategorieEnEdition]

			switch (columnKey) {
				case 'id':
					return <div className="flex flex-col">{category.id}</div>
				case 'name':
					return <div className="flex flex-col">{category.name}</div>
				case 'order':
					return <div className="flex flex-col">{category.order}</div>
				case 'depth':
					return (
						<div className="flex w-fit flex-col" data-tuto="categories-niveau">
							{category.depth === 0 ? 'Section' : category.depth === 1 ? 'Sous-section' : category.depth}
						</div>
					)
				case 'dishes':
					return <div className="flex flex-col">{(category.dishes as unknown[] | undefined)?.length || 0}</div>
				case 'actions':
					return (
						<div className="relative flex items-center justify-start gap-2">
							{/* Boutons, comme dans le tableau des plats : atteignables et actionnables au clavier. */}
							<button
								type="button"
								title="Modifier la catégorie"
								aria-label={`Modifier la catégorie ${category.name ?? ''}`}
								className="cursor-pointer rounded-sm text-lg text-default-400 outline-hidden hover:text-primary focus-visible:ring-2 focus-visible:ring-sky-700 active:opacity-50"
								onClick={() => {
									handleEditCategory(category)
								}}
							>
								<EditIcon />
							</button>
							<button
								type="button"
								title="Supprimer la catégorie"
								aria-label={`Supprimer la catégorie ${category.name ?? ''}`}
								className="cursor-pointer rounded-sm text-lg text-danger outline-hidden hover:text-red-700 focus-visible:ring-2 focus-visible:ring-sky-700 active:opacity-50"
								onClick={() => {
									handleDeleteClick(category)
								}}
							>
								<DeleteIcon />
							</button>
						</div>
					)
				default:
					return cellValue as ReactNode
			}
		},
		[handleEditCategory]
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

	const onChangeCategories = useCallback(
		(newCategory: CategorieEnEdition, isEdit: boolean) => {
			if (isEdit) {
				// edit category
				const newCategoriesList = categories.map(category => {
					if (category.id === newCategory.id) {
						return newCategory
					}
					return category
				})
				setCategories(newCategoriesList)
			} else {
				// add new categories to the list
				const newCategoriesList = [...categories, newCategory]
				setCategories(newCategoriesList)
			}
		},
		[categories]
	)

	const topContent = useMemo(() => {
		return (
			<div className="flex flex-col gap-4">
				<div className="flex flex-wrap items-end justify-between gap-3">
					<Input
						data-tuto="categories-recherche"
						isClearable
						className="w-full sm:max-w-[44%]"
						placeholder="Rechercher une catégorie..."
						startContent={<SearchIcon />}
						value={filterValue}
						onClear={() => onClear()}
						onValueChange={onSearchChange}
					/>
					<div className="flex gap-3" data-tuto="categories-ajout">
						<CategoriesModal
							ref={modalRef}
							session={session}
							onChangeCategories={onChangeCategories}
							dishes={dishes}
							menus={menus}
							categories={categoriesFromParent}
						/>
					</div>
				</div>
				<div className="flex items-center justify-between">
					<span className="text-small text-default-400">Total : {categories.length} catégories</span>
					<label className="flex items-center text-small text-default-400">
						Éléments par page:
						<select
							className="bg-transparent text-small text-default-400 outline-hidden"
							onChange={onRowsPerPageChange}
						>
							<option value="15">15</option>
							<option value="30">30</option>
							<option value={categories.length}>{categories.length}</option>
						</select>
					</label>
				</div>
			</div>
		)
	}, [
		filterValue,
		onRowsPerPageChange,
		categories,
		onSearchChange,
		hasSearchFilter,
		categoriesFromParent,
		dishes,
		menus,
		onChangeCategories,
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

	const [categoryToDelete, setCategoryToDelete] = useState<CategorieEnEdition | null>(null)

	const confirmationModalRef = useRef<CommandesConfirmation>(null)

	const handleDeleteClick = (category: CategorieEnEdition) => {
		setCategoryToDelete(category)
		confirmationModalRef?.current?.open()
	}

	const handleDeleteConfirmed = () => {
		if (categoryToDelete) {
			deleteCategory(categoryToDelete.id!, session).then(() => {
				const newCategoriesList = categories.filter(category => category.id !== categoryToDelete.id)
				setCategories(newCategoriesList)
			})
		}
	}

	// Prevent ResizeObserver errors during SSR/hydration
	if (!mounted) {
		return <div className="flex min-h-[400px] items-center justify-center">Chargement...</div>
	}

	return (
		<>
			<ConfirmationModal
				ref={confirmationModalRef}
				message={`Êtes-vous sûr de vouloir supprimer cette catégorie ?`}
				onConfirm={handleDeleteConfirmed}
			/>
			<div className="w-full min-w-0" data-tuto="categories-tableau">
				<Table
					aria-label="Tableau des catégories"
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
					<TableBody emptyContent={'Aucune catégorie trouvée'} items={sortedItems}>
						{item => (
							<TableRow key={item.id}>{columnKey => <TableCell>{renderCell(item, columnKey)}</TableCell>}</TableRow>
						)}
					</TableBody>
				</Table>
			</div>
		</>
	)
}
