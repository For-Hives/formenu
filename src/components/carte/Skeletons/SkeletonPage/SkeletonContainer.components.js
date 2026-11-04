import SkeletonListComponents from '@/components/carte/Skeletons/SkeletonComponent/SkeletonList.components'
import SkeletonNavComponents from '@/components/carte/Skeletons/SkeletonComponent/SkeletonNav.components'

export function SkeletonContainerComponents() {
	return (
		<>
			<SkeletonNavComponents />
			<SkeletonListComponents />
		</>
	)
}
