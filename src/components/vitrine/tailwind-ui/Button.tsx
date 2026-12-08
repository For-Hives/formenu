import clsx from 'clsx'
import Link from 'next/link'
import type { ComponentProps } from 'react'

const baseStyles = {
	solid:
		'group inline-flex items-center justify-center rounded-lg text-center py-2 px-4 text-sm font-semibold focus:outline-hidden focus-visible:outline-2 focus-visible:outline-offset-2',
	outline:
		'group inline-flex ring-1 items-center justify-center rounded-lg text-center py-2 px-4 text-sm focus:outline-hidden',
}

const variantStyles = {
	solid: {
		slate:
			'bg-slate-900 text-white hover:bg-slate-700 hover:text-slate-100 active:bg-slate-800 active:text-slate-300 focus-visible:outline-slate-900',
		blue: 'bg-formenu-indigo-600 text-white hover:text-slate-100 hover:bg-formenu-indigo-500 active:bg-formenu-indigo-800 active:text-formenu-indigo-100 focus-visible:outline-formenu-indigo-600',
		white:
			'bg-white text-slate-900 hover:bg-formenu-indigo-50 active:bg-formenu-indigo-200 active:text-slate-600 focus-visible:outline-white',
	},
	outline: {
		slate:
			'ring-slate-400 text-slate-700 hover:text-slate-900 hover:ring-slate-500 active:bg-slate-100 active:text-slate-600 focus-visible:outline-formenu-indigo-600 focus-visible:ring-slate-400',
		white:
			'ring-slate-700 text-white hover:ring-slate-500 active:ring-slate-700 active:text-slate-400 focus-visible:outline-white',
	},
}

type Variante = keyof typeof variantStyles
type Couleur = keyof typeof variantStyles.solid | keyof typeof variantStyles.outline

/** Lien (href) ou bouton : les autres propriétés vont à l'élément rendu. */
type ProprietesBouton = { variant?: Variante; color?: Couleur; className?: string } & (
	| ({ href: string } & Omit<ComponentProps<typeof Link>, 'href' | 'className' | 'color'>)
	| ({ href?: undefined } & Omit<ComponentProps<'button'>, 'className' | 'color'>)
)

export function Button({ variant = 'solid', color = 'slate', className, href, ...props }: ProprietesBouton) {
	className = clsx(baseStyles[variant], (variantStyles[variant] as Record<Couleur, string>)[color], className)

	return href ? (
		<Link href={href} className={className} {...(props as Omit<ComponentProps<typeof Link>, 'href'>)} />
	) : (
		<button className={className} {...(props as ComponentProps<'button'>)} />
	)
}
