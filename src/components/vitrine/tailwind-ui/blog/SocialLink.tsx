import Link from 'next/link'
import type { ComponentProps, ComponentType } from 'react'

export default function SocialLink({
	icon: Icon,
	...props
}: { icon: ComponentType<{ className?: string }> } & ComponentProps<typeof Link>) {
	return (
		<Link className="group -m-1 p-1" {...props}>
			<Icon className="h-6 w-6 fill-slate-500 transition group-hover:fill-slate-600" />
		</Link>
	)
}
