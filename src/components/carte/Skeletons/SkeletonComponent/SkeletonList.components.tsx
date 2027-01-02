import { SkeletonComponents } from '@/components/carte/Skeletons/SkeletonComponent/Skeleton.components'
import SkeletonDishComponents from '@/components/carte/Skeletons/SkeletonComponent/SkeletonDish.components'

function SkeletonListComponents() {
	return (
		<div className={'container-menu'}>
			<div className={`container-sub-menus min-h-[calc(100vh-25rem)]`}>
				<div className={'flex w-full items-center justify-start'}>
					<SkeletonComponents className={'btn-primary'} />
				</div>
				<div className={'flex w-full items-center justify-start'}>
					<SkeletonComponents className={'btn-primary'} />
				</div>
				<div className={'flex w-full items-center justify-end'}>
					<SkeletonComponents className={'btn-alt-primary'} />
				</div>
				<div className={`container-dishes`}>
					<SkeletonDishComponents />
					<SkeletonDishComponents />
					<SkeletonDishComponents />
					<SkeletonDishComponents />
					<SkeletonDishComponents />
				</div>
				<div className={'flex w-full items-center justify-start'}>
					<SkeletonComponents className={'btn-primary'} />
				</div>
			</div>
		</div>
	)
}

export default SkeletonListComponents
