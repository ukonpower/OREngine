type Props = { size?: number };

// 並べ替えのつまみの印。2列×3段の点
export const GripIcon = ( { size = 16 }: Props ) => {

	return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
		<circle cx="9" cy="6" r="1.75" fill="currentColor" />
		<circle cx="15" cy="6" r="1.75" fill="currentColor" />
		<circle cx="9" cy="12" r="1.75" fill="currentColor" />
		<circle cx="15" cy="12" r="1.75" fill="currentColor" />
		<circle cx="9" cy="18" r="1.75" fill="currentColor" />
		<circle cx="15" cy="18" r="1.75" fill="currentColor" />
	</svg>;

};
