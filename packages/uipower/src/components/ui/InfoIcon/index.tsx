type Props = { size?: number };

// 補足の説明があることを示す印（丸に i）。Tooltip で包んで使う
export const InfoIcon = ( { size = 12 }: Props ) => {

	return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
		<circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2"/>
		<path d="M12 11V17" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
		<circle cx="12" cy="7.5" r="1.25" fill="currentColor"/>
	</svg>;

};
