import { SkeletonComponents } from '@/components/carte/Skeletons/SkeletonComponent/Skeleton.components'

function SkeletonDishComponents() {
	return (
		<>
			{/* ----------- Container -------------- */}
			<section
				className={`relative my-2 flex w-full items-center justify-center rounded-lg border-l-3 border-cyan-500 bg-gray-50 p-4 shadow-xl`}
			>
				<div className={'absolute -right-4 -top-4'}>
					<SkeletonComponents className={'z-10 h-[40px] w-[40px] rounded-full'} />
				</div>

				<section className={`flex h-full w-full flex-col gap-4`}>
					<div className={'flex w-full items-center justify-start gap-4'}>
						<SkeletonComponents className={'h-[25px] w-1/3 rounded-sm'} />
					</div>
					<div className={`flex h-full w-full items-end justify-between gap-8 pl-4`}>
						<SkeletonComponents className={'h-[75px] w-full rounded-sm'} />
						<div className={'flex h-full flex-col items-end justify-end'}>
							<SkeletonComponents className={'h-[20px] w-[25px] rounded-sm'} />
						</div>
					</div>
				</section>
			</section>
		</>
	)
}

export default SkeletonDishComponents
