type Props = { size?: number };

// 減らす操作の印。PlusIcon と並べたときに線の位置と太さが揃うよう SVG で描く
export const MinusIcon = ( { size = 16 }: Props ) => {

	return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
		<path d="M4 12H20" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
	</svg>;

};
