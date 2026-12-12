import { ArrowIcon, CameraIcon, CheckIcon, ComponentIcon, CrossIcon, CursorIcon, EyeIcon, FolderIcon, GripIcon, InfoIcon, KeyframeIcon, LightIcon, LinkIcon, MaterialIcon, MeshIcon, MetronomeIcon, MinusIcon, Panel, PauseIcon, PlayIcon, PlusIcon, ShaderIcon, TextureIcon } from '../src';

import style from './IconsPanel.module.scss';

const ICONS: { label: string, node: React.ReactNode }[] = [
	{ label: 'Arrow', node: <ArrowIcon /> },
	{ label: 'Camera', node: <CameraIcon /> },
	{ label: 'Check', node: <CheckIcon /> },
	{ label: 'Component', node: <ComponentIcon /> },
	{ label: 'Cross', node: <CrossIcon /> },
	{ label: 'Cursor', node: <CursorIcon /> },
	{ label: 'Eye', node: <EyeIcon /> },
	{ label: 'Folder', node: <FolderIcon /> },
	{ label: 'Grip', node: <GripIcon /> },
	{ label: 'Info', node: <InfoIcon size={16} /> },
	{ label: 'Keyframe', node: <KeyframeIcon /> },
	{ label: 'Light', node: <LightIcon /> },
	{ label: 'Link', node: <LinkIcon /> },
	{ label: 'Material', node: <MaterialIcon /> },
	{ label: 'Mesh', node: <MeshIcon /> },
	{ label: 'Metronome', node: <MetronomeIcon /> },
	{ label: 'Pause', node: <PauseIcon /> },
	{ label: 'Play', node: <PlayIcon /> },
	{ label: 'Plus', node: <PlusIcon /> },
	{ label: 'Minus', node: <MinusIcon /> },
	{ label: 'Shader', node: <ShaderIcon /> },
	{ label: 'Texture', node: <TextureIcon /> },
];

// *Icon を名前つきのマスに並べる一覧
export const IconsPanel = () => {

	return (
		<Panel>
			<div className={style.grid}>
				{ICONS.map( ( icon ) => (
					<div key={icon.label} className={style.cell}>
						<div className={style.icon}>{icon.node}</div>
						<div className={style.label}>{icon.label}</div>
					</div>
				) )}
			</div>
		</Panel>
	);

};
