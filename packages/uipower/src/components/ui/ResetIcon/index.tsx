type Props = { size?: number };

// 既定値へ戻す操作の印（左回りの矢印）
export const ResetIcon = ( { size = 16 }: Props ) => {

	return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
		<path d="M5 12A7 7 0 1 0 7.5 6.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
		<path d="M5 4V9H10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
	</svg>;

};
