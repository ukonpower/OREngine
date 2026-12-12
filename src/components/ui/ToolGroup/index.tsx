import { ToolButton } from '../ToolButton';

import style from './index.module.scss';

export type ToolGroupOption<T extends string> = {
	value: T;
	icon: React.ReactNode;
	label?: string;
	title?: string;
};

type ToolGroupProps<T extends string> = {
	options: ToolGroupOption<T>[];
	value: T;
	onChange: ( value: T ) => void;
};

// 道具のうち1つだけを選ぶ組（ビューポートの「選ぶ／描く」の切り替えなど）。受け取る形は SegmentedControl と同じ
export const ToolGroup = <T extends string>( props: ToolGroupProps<T> ) => {

	return <div className={style.toolGroup} role="group">
		{props.options.map( ( option ) => (
			<ToolButton
				key={option.value}
				icon={option.icon}
				label={option.label}
				title={option.title}
				active={option.value === props.value}
				onClick={() => props.onChange( option.value )}
			/>
		) )}
	</div>;

};
