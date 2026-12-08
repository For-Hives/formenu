import type { SelectProps } from '@heroui/react'

export const customInput = {
	base: '!no-underline text-gray-700',
	label: 'text-gray-700',
	input: ['bg-transparent', 'text-gray-700/90', 'placeholder:text-gray-700/25', '!no-underline'],
	innerWrapper: 'bg-transparent !no-underline !text-gray-700',
	inputWrapper: [
		'shadow-none',
		'border',
		'border-cyan-900/25',
		'bg-gray-50',
		'hover:bg-gray-100',
		'group-data-[focused=true]:bg-gray-200',
		'!cursor-text',
	],
	trigger: [
		'shadow-none',
		'border',
		'border-cyan-900/25',
		'bg-gray-50',
		'hover:bg-gray-100',
		'group-data-[focused=true]:bg-gray-200',
		'!cursor-text',
		'!no-underline',
		'text-gray-700/90',
	],
}

/**
 * Liste d'un Select lisible par les lecteurs d'écran, même dans une modale. Contournement d'un bogue de HeroUI 2.7+ :
 * la modale masque le reste de la page avec ariaHideOutside de @react-aria/overlays, mais la liste du Select se
 * protège avec la copie de @heroui/aria-utils (keepVisible), qui ne voit pas l'observateur de la modale : la liste
 * recevait aria-hidden="true". react-aria laisse visible tout élément ajouté portant data-react-aria-top-layer.
 */
export const popoverAccessible = { 'data-react-aria-top-layer': 'true' } as unknown as SelectProps['popoverProps']
