type Props = { size?: number };

// 検索・絞り込みの印（虫眼鏡）
export const SearchIcon = ( { size = 16 }: Props ) => {

	return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
		<circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="2"/>
		<path d="M16 16L20 20" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
	</svg>;

};
